#!/usr/bin/env sh
# ---------------------------------------------------------------------------
# Harness di regressione per il gate pre-commit "fail-closed".
#
# Scopo:
#   Verifica che scripts/scan-staged-secrets.sh scansiona i contenuti
#   EFFETTIVAMENTE in stage e che OGNI errore blocchi il commit (fail-closed).
#
# Invocazione (da qualsiasi directory; nessuna dipendenza aggiuntiva):
#   sh scripts/tests/scan-staged-secrets.test.sh
#   sh "$(git rev-parse --show-toplevel)/scripts/tests/scan-staged-secrets.test.sh"
#
# Note di riproducibilita':
#   - la root del progetto e' derivata dal percorso di QUESTO script, non da
#     percorsi assoluti cablati;
#   - gli esperimenti girano in repository/worktree temporanei usa-e-getta
#     (mktemp); il repository VYBE non e' mai bersaglio dei test;
#   - nessuna configurazione Git globale viene toccata: `git config` scrive
#     solo nel .git locale dei repo temporanei;
#   - il cleanup rimuove solo la directory temporanea creata dal test;
#   - le fixture sono SINTETICHE (token fittizio casuale); nessun segreto reale.
#
# Categorie di test (mantenute distinte):
#   [STUB] usa uno scanner fittizio (`trufflehog` via PATH) e/o un `git`
#          fittizio per iniettare errori deterministici;
#   [REAL] usa il binario TruffleHog reale attraverso la catena husky completa.
#
# Exit code:
#   0 = suite COMPLETA PASS
#   1 = almeno un test FALLITO
#   2 = suite INCOMPLETA (una prova obbligatoria [REAL] non eseguibile)
# ---------------------------------------------------------------------------
set -u

# --- root del progetto derivata dal percorso dello script -------------------
SELF_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P) || exit 2
PROJ_ROOT=$(CDPATH= cd -- "$SELF_DIR/../.." && pwd -P) || exit 2
SRC="$PROJ_ROOT/scripts/scan-staged-secrets.sh"

if [ ! -f "$SRC" ]; then
  echo "ERRORE: script del gate non trovato: $SRC" >&2
  exit 2
fi

REAL_GIT=$(command -v git 2>/dev/null || :)
if [ -z "$REAL_GIT" ]; then
  echo "ERRORE: 'git' non trovato nel PATH" >&2
  exit 2
fi

TRUFFLEHOG=$(command -v trufflehog 2>/dev/null || :)
REAL_OK=1
[ -n "$TRUFFLEHOG" ] || REAL_OK=0

ROOT=$(mktemp -d "${TMPDIR:-/tmp}/vybe-hook-test.XXXXXX") || exit 2
RUN_OUT="$ROOT/run.out"; RUN_ERR="$ROOT/run.err"
PASS=0; FAIL=0; SKIP=0; FAILED=""
ok(){
  if [ "$2" = "$3" ]; then
    echo "  PASS $1"; PASS=$((PASS+1))
  else
    echo "  FAIL $1 (expected=[$3] got=[$2])"; FAIL=$((FAIL+1))
    FAILED="$FAILED
  - $1"
  fi
}
skip(){ echo "  SKIP $1 ($2)"; SKIP=$((SKIP+1)); }
h12(){ shasum | cut -c1-12; }
st(){ printf '%s' "$1" | h12; }

# ------------------------------------------------------------------ [STUB] stub
STUBDIR="$ROOT/bin"; mkdir -p "$STUBDIR"
cat > "$STUBDIR/trufflehog" <<'STUB'
#!/usr/bin/env sh
mode=${STUB_MODE:-dump}
snap=""; prev=""
for a in "$@"; do [ "$prev" = "filesystem" ] && { snap=$a; break; }; prev=$a; done
case "$mode" in
  dump)
    : > "${STUB_LOG:-/dev/null}"
    stat -f '%Lp' "$snap" 2>/dev/null > "${STUB_MODE_LOG:-/dev/null}" || :
    find "$snap" -type f -print0 | while IFS= read -r -d '' f; do
      printf '%s|%s\0' "${f#"$snap"/}" "$(shasum "$f" | cut -c1-12)"
    done >> "${STUB_LOG:-/dev/null}"
    exit 0 ;;
  find)
    printf '%s\n' '{"DetectorName":"StubDetector","Raw":"SYNTHETIC-FAKE-VALUE-1234567890"}'
    exit 183 ;;
  error)
    echo 'stub scanner internal failure' >&2
    exit 2 ;;
  slow)
    echo $$ > "${STUB_PIDFILE:-/dev/null}"
    sleep 2
    exit 0 ;;
esac
exit 0
STUB
chmod 0755 "$STUBDIR/trufflehog"

# ------------------------------------------------------- [STUB] git fittizio
FAKEDIR="$ROOT/fakebin"; mkdir -p "$FAKEDIR"
cat > "$FAKEDIR/git" <<FAKEGIT
#!/usr/bin/env sh
REAL_GIT="$REAL_GIT"
if [ "\$1" = "diff" ]; then
  hc=0; hr=0
  for a in "\$@"; do [ "\$a" = "--cached" ] && hc=1; [ "\$a" = "--raw" ] && hr=1; done
  if [ "\$hc" = "1" ]; then
    if [ "\$hr" = "1" ] && [ "\${FAKE_DIFF_RAW_FAIL:-0}" = "1" ]; then echo 'fake: raw diff failure' >&2; exit 128; fi
    if [ "\$hr" = "0" ] && [ "\${FAKE_DIFF_FAIL:-0}" = "1" ]; then echo 'fake: diff failure' >&2; exit 128; fi
  fi
fi
if [ "\$1" = "checkout-index" ]; then
  if [ "\${FAKE_EXTRACT_FAIL:-0}" = "1" ]; then echo 'fake: extraction failure' >&2; exit 128; fi
  if [ "\${FAKE_EXTRACT_PARTIAL:-0}" = "1" ]; then
    px=""
    for a in "\$@"; do case "\$a" in --prefix=*) px=\${a#--prefix=};; esac; done
    [ -n "\$px" ] && { mkdir -p "\$px"; printf 'PARTIAL' > "\$px/only_one.txt"; }
    exit 0
  fi
fi
exec "\$REAL_GIT" "\$@"
FAKEGIT
chmod 0755 "$FAKEDIR/git"

# ---------------------------------------------------------------- helper repo
# Crea un repo temporaneo con la catena husky (core.hooksPath locale) e una
# copia dello script del gate. Non tocca config globali. Stampa il percorso.
setup(){
  d="$ROOT/$1"; m="$d/main"; mkdir -p "$m/scripts" "$m/.husky/_"
  git init -q "$m"
  ( cd "$m" && git config user.email t@t && git config user.name t )
  printf 'base\n' > "$m/base.txt"
  ( cd "$m" && git add base.txt && git commit -q -m base )
  cp "$SRC" "$m/scripts/scan-staged-secrets.sh"
  printf 'set -e\nsh scripts/scan-staged-secrets.sh\n' > "$m/.husky/pre-commit"
  printf '#!/usr/bin/env sh\n. "$(dirname "$0")/h"\n' > "$m/.husky/_/pre-commit"
  cat > "$m/.husky/_/h" <<'H'
#!/usr/bin/env sh
n=$(basename "$0")
s=$(dirname "$(dirname "$0")")/$n
[ ! -f "$s" ] && exit 0
sh -e "$s" "$@"
H
  chmod 0755 "$m/.husky/pre-commit" "$m/.husky/_/pre-commit" "$m/.husky/_/h" "$m/scripts/scan-staged-secrets.sh"
  ( cd "$m" && git config core.hooksPath .husky/_ )
  printf '%s' "$m"
}

echo "===== HARNESS scan-staged-secrets (project root: $PROJ_ROOT) ==============="
echo "      trufflehog reale: ${TRUFFLEHOG:-NON DISPONIBILE}"

echo "### T00 il gate esiste ed e' non vuoto"
ok "T00 gate presente" "$([ -s "$SRC" ] && echo yes)" "yes"

echo "### T25 (root package.json) nessun comando TruffleHog git eseguibile via npm"
if [ -f "$PROJ_ROOT/package.json" ]; then
  ok "T25 pre-commit punta allo script" "$(grep -c '"pre-commit": "sh scripts/scan-staged-secrets.sh"' "$PROJ_ROOT/package.json")" "1"
  ok "T25 nessun 'trufflehog git' nello script pre-commit" "$(grep -c '"pre-commit": "trufflehog git' "$PROJ_ROOT/package.json")" "0"
else
  skip "T25 root package.json" "package.json assente"
fi

# =========================================================== [STUB] snapshot
echo "### T01 [STUB] nessun file in stage -> OK dichiarato, nessuna scansione"
r=$(setup t01); ( cd "$r" && PATH="$STUBDIR:$PATH" STUB_MODE=dump sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T01 exit 0" "$rc" "0"
ok "T01 messaggio" "$(grep -c 'nessuna scansione' "$RUN_OUT")" "1"

echo "### T02 [STUB] file aggiunto in stage scansionato col contenuto corretto"
r=$(setup t02); ( cd "$r" && printf 'HELLO-A\n' > added.txt && git add added.txt )
( cd "$r" && PATH="$STUBDIR:$PATH" STUB_MODE=dump STUB_LOG="$ROOT/t02.man" sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T02 exit 0" "$rc" "0"
ok "T02 nome presente" "$(tr '\0' '\n' < "$ROOT/t02.man" | grep -c '^added.txt|')" "1"
ok "T02 hash contenuto" "$(tr '\0' '\n' < "$ROOT/t02.man" | grep '^added.txt|' | cut -d'|' -f2)" "$(st 'HELLO-A
')"

echo "### T03 [STUB] la versione in STAGE prevale sul working tree"
r=$(setup t03)
( cd "$r" && printf 'V1\n' > trk.txt && git add trk.txt && git commit -q -m v1 )
( cd "$r" && printf 'V2-STAGED\n' > trk.txt && git add trk.txt && printf 'V3-WORKTREE\n' > trk.txt && printf 'B\n' > b.txt && git add b.txt )
( cd "$r" && PATH="$STUBDIR:$PATH" STUB_MODE=dump STUB_LOG="$ROOT/t03.man" sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T03 exit 0" "$rc" "0"
ok "T03 trk.txt = V2(stage)" "$(tr '\0' '\n' < "$ROOT/t03.man" | grep '^trk.txt|' | cut -d'|' -f2)" "$(st 'V2-STAGED
')"
ok "T03 trk.txt != V3(worktree)" "$([ "$(tr '\0' '\n' < "$ROOT/t03.man" | grep '^trk.txt|' | cut -d'|' -f2)" != "$(st 'V3-WORKTREE
')" ] && echo yes)" "yes"

# ==================================================== [STUB] nomi file/percorsi
echo "### T04 [STUB] nome file con NEWLINE: entrambi i file scansionati"
r=$(setup t04); nlname=$(printf 'we\nird.txt')
( cd "$r" && printf 'NL-A\n' > "$nlname" && printf 'NL-B\n' > plain.txt && git add -- "$nlname" plain.txt )
( cd "$r" && PATH="$STUBDIR:$PATH" STUB_MODE=dump STUB_LOG="$ROOT/t04.man" sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T04 exit 0" "$rc" "0"
ok "T04 due entry" "$(tr '\0' '\n' < "$ROOT/t04.man" | grep -c '|')" "2"
ok "T04 frammento dopo newline" "$(tr '\0' '\n' < "$ROOT/t04.man" | grep -c '^ird.txt|')" "1"
ok "T04 plain.txt presente" "$(tr '\0' '\n' < "$ROOT/t04.man" | grep -c '^plain.txt|')" "1"

echo "### T05 [STUB] nome file con SPAZIO"
r=$(setup t05); ( cd "$r" && printf 'SP\n' > "a b c.txt" && git add "a b c.txt" )
( cd "$r" && PATH="$STUBDIR:$PATH" STUB_MODE=dump STUB_LOG="$ROOT/t05.man" sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T05 exit 0" "$rc" "0"
ok "T05 nome con spazio" "$(tr '\0' '\n' < "$ROOT/t05.man" | grep -c '^a b c.txt|')" "1"

echo "### T06 [STUB] symlink con nome problematico e target ESTERNO: normalizzato, non seguito"
r=$(setup t06); ( cd "$r" && ln -s /etc/hosts "ev link" && git add "ev link" )
( cd "$r" && PATH="$STUBDIR:$PATH" STUB_MODE=dump STUB_LOG="$ROOT/t06.man" sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T06 exit 0" "$rc" "0"
ok "T06 contenuto = testo del target" "$(tr '\0' '\n' < "$ROOT/t06.man" | grep '^ev link|' | cut -d'|' -f2)" "$(st '/etc/hosts')"
ok "T06 NON ha letto /etc/hosts" "$([ "$(tr '\0' '\n' < "$ROOT/t06.man" | grep -c '|')" = "1" ] && [ "$(tr '\0' '\n' < "$ROOT/t06.man" | grep '^ev link|' | cut -d'|' -f2)" != "$(shasum /etc/hosts | cut -c1-12)" ] && echo yes)" "yes"

echo "### T07 [STUB] gitlink/submodule in stage -> rifiutato (E_UNSUPPORTED)"
r=$(setup t07)
( cd "$r" && git update-index --add --cacheinfo "160000,$(git rev-parse HEAD),submod" )
( cd "$r" && PATH="$STUBDIR:$PATH" STUB_MODE=dump sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T07 exit 5" "$rc" "5"
ok "T07 messaggio" "$(grep -c 'E_UNSUPPORTED' "$RUN_ERR")" "1"

echo "### T08 [STUB] solo CANCELLAZIONI in stage -> comportamento dichiarato (nessuna scansione)"
r=$(setup t08)
( cd "$r" && printf 'x\n' > del.txt && git add del.txt && git commit -q -m add )
( cd "$r" && git rm -q del.txt )
( cd "$r" && PATH="$STUBDIR:$PATH" STUB_MODE=find sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T08 exit 0" "$rc" "0"
ok "T08 messaggio" "$(grep -c 'nessuna scansione' "$RUN_OUT")" "1"
ok "T08 cancellazione ancora in stage" "$(cd "$r" && git diff --cached --name-only)" "del.txt"

echo "### T23 [STUB] file NON in stage non viene scansionato"
r=$(setup t23); ( cd "$r" && printf 'SECRET-UNTRACKED\n' > untracked.txt )
( cd "$r" && PATH="$STUBDIR:$PATH" STUB_MODE=find sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T23 exit 0" "$rc" "0"

# =============================================== [STUB] prerequisiti ed errori
echo "### T09 [STUB] fuori da un repo Git -> E_PREREQ"
nd="$ROOT/norepo"; mkdir -p "$nd"
( cd "$nd" && PATH="$STUBDIR:$PATH" STUB_MODE=dump sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T09 exit 5" "$rc" "5"
ok "T09 messaggio" "$(grep -c 'E_PREREQ' "$RUN_ERR")" "1"

echo "### T10 [STUB] scanner assente -> E_PREREQ (bloccante)"
r=$(setup t10); ( cd "$r" && printf 'x\n' > f.txt && git add f.txt )
( cd "$r" && PATH="/usr/bin:/bin" sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T10 exit 5" "$rc" "5"
ok "T10 messaggio" "$(grep -c 'E_PREREQ' "$RUN_ERR")" "1"

echo "### T11 [STUB] 'git diff --cached' fallisce -> E_GIT non-zero"
r=$(setup t11); ( cd "$r" && printf 'x\n' > f.txt && git add f.txt )
( cd "$r" && PATH="$FAKEDIR:$STUBDIR:$PATH" FAKE_DIFF_FAIL=1 STUB_MODE=dump sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T11 exit 2" "$rc" "2"
ok "T11 messaggio" "$(grep -c 'E_GIT' "$RUN_ERR")" "1"

echo "### T24 [STUB] 'git diff --cached --raw' fallisce -> E_GIT non-zero"
r=$(setup t24); ( cd "$r" && printf 'x\n' > f.txt && git add f.txt )
( cd "$r" && PATH="$FAKEDIR:$STUBDIR:$PATH" FAKE_DIFF_RAW_FAIL=1 STUB_MODE=dump sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T24 exit 2" "$rc" "2"
ok "T24 messaggio" "$(grep -c 'E_GIT' "$RUN_ERR")" "1"

echo "### T12 [STUB] estrazione (checkout-index) fallisce -> E_EXTRACT non-zero"
r=$(setup t12); ( cd "$r" && printf 'x\n' > f.txt && git add f.txt )
( cd "$r" && PATH="$FAKEDIR:$STUBDIR:$PATH" FAKE_EXTRACT_FAIL=1 STUB_MODE=dump sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T12 exit 3" "$rc" "3"
ok "T12 messaggio" "$(grep -c 'E_EXTRACT' "$RUN_ERR")" "1"

echo "### T13 [STUB] estrazione PARZIALE -> nessun falso OK"
r=$(setup t13); ( cd "$r" && printf 'a\n' > a.txt && printf 'b\n' > b.txt && git add a.txt b.txt )
( cd "$r" && PATH="$FAKEDIR:$STUBDIR:$PATH" FAKE_EXTRACT_PARTIAL=1 STUB_MODE=dump sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T13 exit 3" "$rc" "3"
ok "T13 messaggio incompleto" "$(grep -c 'estrazione incompleta' "$RUN_ERR")" "1"
ok "T13 nessun OK" "$(grep -c 'OK: nessun segreto' "$RUN_OUT")" "0"

echo "### T14 [STUB] scanner in errore -> E_SCANNER bloccante"
r=$(setup t14); ( cd "$r" && printf 'x\n' > f.txt && git add f.txt )
( cd "$r" && PATH="$STUBDIR:$PATH" STUB_MODE=error sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T14 exit 4" "$rc" "4"
ok "T14 messaggio" "$(grep -c 'E_SCANNER' "$RUN_ERR")" "1"

echo "### T15 [STUB] scanner con FINDING -> BLOCCATO, nessun leak del valore"
r=$(setup t15); ( cd "$r" && printf 'x\n' > f.txt && git add f.txt )
( cd "$r" && PATH="$STUBDIR:$PATH" STUB_MODE=find sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T15 exit 1" "$rc" "1"
ok "T15 messaggio BLOCCATO" "$(grep -c 'BLOCCATO' "$RUN_ERR")" "1"
ok "T15 rilevatore mostrato" "$(grep -c 'StubDetector' "$RUN_ERR")" "1"
ok "T15 valore non stampato (stdout)" "$(grep -c 'SYNTHETIC-FAKE-VALUE' "$RUN_OUT")" "0"
ok "T15 valore non stampato (stderr)" "$(grep -c 'SYNTHETIC-FAKE-VALUE' "$RUN_ERR")" "0"

echo "### T20 [STUB] variabili di config NON indeboliscono il gate"
r=$(setup t20); ( cd "$r" && printf 'x\n' > f.txt && git add f.txt )
( cd "$r" && PATH="$STUBDIR:$PATH" STUB_MODE=find VYBE_SECRET_SCANNER=/bin/true VYBE_SECRET_SCAN_VERIFY=1 VYBE_SECRET_SCAN_MODE=verify VYBE_ALLOW=1 sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T20 exit 1 (non indebolito)" "$rc" "1"
ok "T20 messaggio BLOCCATO" "$(grep -c 'BLOCCATO' "$RUN_ERR")" "1"

echo "### T21 [STUB] permessi restrittivi sulla snapshot (atteso 700)"
r=$(setup t21); ( cd "$r" && printf 'x\n' > f.txt && git add f.txt )
( cd "$r" && PATH="$STUBDIR:$PATH" STUB_MODE=dump STUB_MODE_LOG="$ROOT/t21.mode" sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
ok "T21 exit 0" "$rc" "0"
ok "T21 snapshot 700" "$(cat "$ROOT/t21.mode")" "700"

echo "### T22 [STUB] SIGTERM -> cleanup + uscita non-zero (143)"
r=$(setup t22); ( cd "$r" && printf 'x\n' > f.txt && git add f.txt )
TM22="$ROOT/tmp22"; mkdir -p "$TM22"
( cd "$r" && exec env PATH="$STUBDIR:$PATH" STUB_MODE=slow STUB_PIDFILE="$ROOT/t22.pid" TMPDIR="$TM22" sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR" &
wp=$!; sleep 1; kill -TERM "$wp" 2>/dev/null; wait "$wp"; rc=$?
ok "T22 exit 143" "$rc" "143"
ok "T22 nessun temporaneo residuo" "$(ls -A "$TM22" | wc -l | tr -d ' ')" "0"
[ -s "$ROOT/t22.pid" ] && kill -TERM "$(cat "$ROOT/t22.pid")" 2>/dev/null; :

echo "### T18 [STUB] indice e staging invariati dopo esecuzione con successo"
r=$(setup t18); ( cd "$r" && printf 'x\n' > f.txt && git add f.txt )
before="$(cd "$r" && git ls-files -s | shasum)"
( cd "$r" && PATH="$STUBDIR:$PATH" STUB_MODE=dump sh "$SRC" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
after="$(cd "$r" && git ls-files -s | shasum)"
ok "T18 exit 0" "$rc" "0"
ok "T18 indice invariato" "$after" "$before"

# ================================================= [REAL] TruffleHog + hook vero
if [ "$REAL_OK" = "1" ]; then
  echo "### T16/T17 [REAL] FINDING con TruffleHog REALE via hook: commit bloccato, staging intatto"
  r=$(setup t16)
  # Fixture SINTETICA costruita a runtime in DUE frammenti: il token completo
  # non compare mai come stringa letterale nel sorgente, altrimenti il gate
  # bloccherebbe il commit di questo stesso harness (rilevatore "Github").
  GH_TOKEN=$(printf 'ghp_%s%s' 'a1B2c3D4e5F6g7H8' 'i9J0k1L2m3N4o5P6q7R8')
  ( cd "$r" && printf 'token = %s\n' "$GH_TOKEN" > leak.txt && git add leak.txt )
  head_before="$(cd "$r" && git rev-parse HEAD)"
  idx_before="$(cd "$r" && git ls-files -s | shasum)"
  st_before="$(cd "$r" && git status --porcelain | shasum)"
  ( cd "$r" && git commit -q -m "should-be-blocked" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
  ok "T16 commit bloccato (rc!=0)" "$([ "$rc" -ne 0 ] && echo yes)" "yes"
  ok "T16 nessun nuovo commit" "$(cd "$r" && git rev-parse HEAD)" "$head_before"
  ok "T17 indice invariato" "$(cd "$r" && git ls-files -s | shasum)" "$idx_before"
  ok "T17 status invariato" "$(cd "$r" && git status --porcelain | shasum)" "$st_before"
  ok "T17 file ancora in stage" "$(cd "$r" && git diff --cached --name-only)" "leak.txt"

  echo "### T19 [REAL] commit NORMALE non vuoto con hook REALE (regressione commit vuoto)"
  r=$(setup t19)
  ( cd "$r" && printf 'clean content\n' > ok.txt && git add ok.txt )
  ( cd "$r" && git commit -q -m "normal" ) >"$RUN_OUT" 2>"$RUN_ERR"; rc=$?
  ok "T19 commit exit 0" "$rc" "0"
  ok "T19 tree != parent" "$([ "$(cd "$r" && git rev-parse HEAD^{tree})" != "$(cd "$r" && git rev-parse HEAD~1^{tree})" ] && echo yes)" "yes"
  ok "T19 file incluso" "$(cd "$r" && git ls-tree --name-only HEAD | grep -c '^ok.txt$')" "1"
  ok "T19 index svuotato" "$(cd "$r" && git diff --cached --name-only | wc -l | tr -d ' ')" "0"
  ok "T19 conteggio commit" "$(cd "$r" && git rev-list --count HEAD)" "2"
else
  echo "### [REAL] TruffleHog non disponibile: T16/T17/T19 non eseguibili"
  skip "T16/T17 (finding via hook reale)" "trufflehog assente"
  skip "T19 (commit non vuoto con hook reale)" "trufflehog assente"
fi

# ------------------------------------------------------------------- verdetto
echo "=========================================================================="
RESULT=0
if [ "$FAIL" -gt 0 ]; then
  RESULT=1; VERDICT="FAIL"
elif [ "$SKIP" -gt 0 ]; then
  RESULT=2; VERDICT="INCOMPLETE"
else
  VERDICT="PASS"
fi
echo "RISULTATO: suite=$VERDICT  PASS=$PASS  FAIL=$FAIL  SKIP=$SKIP"
[ "$FAIL" -gt 0 ] && echo "FALLITI:$FAILED"
rm -rf "$ROOT"
exit $RESULT
