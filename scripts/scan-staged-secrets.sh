#!/usr/bin/env sh
# Gate pre-commit: scansiona i contenuti EFFETTIVAMENTE in stage (fail-closed).
#
# Perche' non "trufflehog git file://. --since-commit HEAD":
#  1) TruffleHog eredita GIT_INDEX_FILE / GIT_DIR che `git commit` esporta ai
#     hook e riscrive l'indice reale: risultato = commit vuoto + staging perso;
#  2) scansionerebbe la cronologia, non cio' che sta per essere committato.
#
# Contratto di exit code (OGNI valore != 0 BLOCCA il commit):
#   0 = nessun segreto rilevato, oppure nessun file da scansionare
#   1 = almeno un segreto rilevato
#   2 = errore Git (lettura indice/diff)
#   3 = errore di estrazione dello snapshot in stage
#   4 = errore dello scanner
#   5 = prerequisiti mancanti o entry non supportata (es. gitlink/submodule)
#
# Policy: OFFLINE e BLOCCANTE su QUALSIASI rilevazione (anche non verificata).
#   Nessuna variabile d'ambiente indebolisce il gate o sostituisce lo scanner:
#   nei test si antepone al PATH una directory con un `trufflehog` fittizio.
#
# Flag verificati su trufflehog 3.97.0 (--fail => exit 183 se trova risultati).
set -eu
umask 077

EX_OK=0; EX_FINDING=1; EX_GIT=2; EX_EXTRACT=3; EX_SCANNER=4; EX_PREREQ=5
SCANNER=trufflehog
TMPROOT=${TMPDIR:-/tmp}

LIST=''; RAW=''; SNAP=''; OUT=''; ERR=''
cleanup() {
  if [ -n "$SNAP" ]; then rm -rf -- "$SNAP" 2>/dev/null || :; fi
  if [ -n "$LIST" ]; then rm -f -- "$LIST" 2>/dev/null || :; fi
  if [ -n "$RAW" ];  then rm -f -- "$RAW"  2>/dev/null || :; fi
  if [ -n "$OUT" ];  then rm -f -- "$OUT"  2>/dev/null || :; fi
  if [ -n "$ERR" ];  then rm -f -- "$ERR"  2>/dev/null || :; fi
  return 0
}
# cleanup anche su interruzione: esce NON-zero senza proseguire lo script.
trap cleanup EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

## 0) prerequisiti
command -v git >/dev/null 2>&1 || { echo "[secrets] E_PREREQ: 'git' non trovato nel PATH" >&2; exit $EX_PREREQ; }
git rev-parse --git-dir >/dev/null 2>&1 || { echo "[secrets] E_PREREQ: non sei in un repository Git" >&2; exit $EX_PREREQ; }
command -v "$SCANNER" >/dev/null 2>&1 || { echo "[secrets] E_PREREQ: '$SCANNER' non trovato nel PATH" >&2; exit $EX_PREREQ; }

## 1) elenco NUL-delimited dei percorsi in stage.
##    Nessuna pipeline: l'exit code di git viene controllato esplicitamente.
LIST=$(mktemp "$TMPROOT/vybe-staged-list.XXXXXX") || { echo "[secrets] E_EXTRACT: creazione file temporaneo fallita" >&2; exit $EX_EXTRACT; }
rc=0
git diff --cached --name-only --diff-filter=ACMR -z > "$LIST" || rc=$?
if [ "$rc" -ne 0 ]; then
  echo "[secrets] E_GIT: 'git diff --cached' fallito (rc=$rc)" >&2
  exit $EX_GIT
fi
if [ ! -s "$LIST" ]; then
  echo "[secrets] nessun file aggiunto/modificato/rinominato in stage: nessuna scansione"
  exit $EX_OK
fi

## 2) tipi di entry non supportati (gitlink/submodule): rifiuto esplicito.
##    Il diff raw e' salvato su file prima di ogni filtro.
RAW=$(mktemp "$TMPROOT/vybe-staged-raw.XXXXXX") || { echo "[secrets] E_EXTRACT: creazione file temporaneo fallita" >&2; exit $EX_EXTRACT; }
rc=0
git diff --cached --raw -z --diff-filter=ACMR > "$RAW" || rc=$?
if [ "$rc" -ne 0 ]; then
  echo "[secrets] E_GIT: 'git diff --cached --raw' fallito (rc=$rc)" >&2
  exit $EX_GIT
fi
gitlinks=$(tr '\0' '\n' < "$RAW" | grep -c '^:[0-7][0-7]* 160000 ' || :)
if [ "${gitlinks:-0}" != "0" ]; then
  echo "[secrets] E_UNSUPPORTED: $gitlinks entry gitlink/submodule in stage: scansione rifiutata" >&2
  exit $EX_PREREQ
fi

## 3) estrazione dei blob in stage come file regolari.
##    I nomi sono gestiti da git stesso (stdin NUL-delimited): spazi e
##    newline nei percorsi sono corretti. L'indice NON viene modificato.
SNAP=$(mktemp -d "$TMPROOT/vybe-staged-snap.XXXXXX") || { echo "[secrets] E_EXTRACT: creazione snapshot fallita" >&2; exit $EX_EXTRACT; }
rc=0
git checkout-index --force --stdin -z --prefix="$SNAP/" < "$LIST" || rc=$?
if [ "$rc" -ne 0 ]; then
  echo "[secrets] E_EXTRACT: 'git checkout-index' fallito (rc=$rc)" >&2
  exit $EX_EXTRACT
fi

## 4) symlink: mai seguire dati esterni. Il target viene scritto come TESTO in
##    un file regolare. find riceve i nomi come ARGOMENTI (non come righe),
##    quindi spazi/newline nei nomi non rompono il ciclo. Nessun eval.
if ! find "$SNAP" -type l -exec sh -c '
  st=0
  for l do
    t=$(readlink "$l") || { st=1; continue; }
    rm -f "$l" || { st=1; continue; }
    printf "%s" "$t" > "$l" || st=1
  done
  exit $st
' sh {} + ; then
  echo "[secrets] E_EXTRACT: normalizzazione dei symlink fallita" >&2
  exit $EX_EXTRACT
fi
leftover=$(find "$SNAP" -type l -print0 | tr -cd '\0' | wc -c | tr -d ' ')
if [ "$leftover" != "0" ]; then
  echo "[secrets] E_EXTRACT: $leftover symlink residui nello snapshot" >&2
  exit $EX_EXTRACT
fi

## 5) completezza: un file regolare per ogni percorso in stage (nessun falso OK
##    se l'estrazione e' parziale). Conteggi NUL-safe.
expected=$(tr -cd '\0' < "$LIST" | wc -c | tr -d ' ')
extracted=$(find "$SNAP" -type f -print0 | tr -cd '\0' | wc -c | tr -d ' ')
if [ "$expected" != "$extracted" ]; then
  echo "[secrets] E_EXTRACT: estrazione incompleta (attesi=$expected estratti=$extracted)" >&2
  exit $EX_EXTRACT
fi

## 6) il processo scanner NON deve ereditare le variabili Git locali
##    (GIT_DIR/GIT_INDEX_FILE/... altrimenti riscriverebbe l'indice reale).
GIT_LOCAL_VARS=$(git rev-parse --local-env-vars 2>/dev/null || :)
set -- env
for v in $GIT_LOCAL_VARS; do set -- "$@" -u "$v"; done

OUT=$(mktemp "$TMPROOT/vybe-staged-out.XXXXXX") || { echo "[secrets] E_SCANNER: creazione file temporaneo fallita" >&2; exit $EX_SCANNER; }
ERR=$(mktemp "$TMPROOT/vybe-staged-err.XXXXXX") || { echo "[secrets] E_SCANNER: creazione file temporaneo fallita" >&2; exit $EX_SCANNER; }

## 7) scansione. --fail => exit 183; --no-verification => nessuna rete.
##    L'output dello scanner non viene mai stampato (puo' contenere segreti).
rc=0
"$@" "$SCANNER" filesystem "$SNAP" \
  --no-update --json --fail --fail-on-scan-errors --no-verification \
  >"$OUT" 2>"$ERR" || rc=$?

case $rc in
  0)
    echo "[secrets] OK: nessun segreto rilevato nei contenuti in stage"
    exit $EX_OK
    ;;
  183)
    hits=$(grep -c '"DetectorName"' "$OUT" 2>/dev/null || :)
    if [ "${hits:-0}" -gt 0 ]; then
      echo "[secrets] BLOCCATO: segreto rilevato nei contenuti in stage" >&2
      # solo metadati del rilevatore: mai il contenuto del finding
      grep -o '"DetectorName":[ ]*"[^"]*"' "$OUT" 2>/dev/null | sort -u | sed 's/^/[secrets]   rilevatore: /' >&2 || :
      exit $EX_FINDING
    fi
    diag=$(wc -l < "$ERR" 2>/dev/null | tr -d ' ' || :)
    echo "[secrets] E_SCANNER: errori di scansione segnalati (rc=$rc, righe_diagnosi=${diag:-?})" >&2
    exit $EX_SCANNER
    ;;
  *)
    diag=$(wc -l < "$ERR" 2>/dev/null | tr -d ' ' || :)
    echo "[secrets] E_SCANNER: lo scanner e' fallito (rc=$rc, righe_diagnosi=${diag:-?})" >&2
    exit $EX_SCANNER
    ;;
esac
