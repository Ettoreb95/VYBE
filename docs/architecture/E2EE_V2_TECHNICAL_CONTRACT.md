# VYBE E2EE V2 Technical Contract

## Contesto e stato attuale

Questo documento definisce il contratto tecnico target per **Opzione C**:

- **E2EE client-side come default** per le nuove conversazioni
- **backup crittografato opt-in**
- **recovery key controllata dall'utente**

Il contratto e' progettato sulla base dello stato reale del codice oggi osservato in sola lettura:

- il backend attuale puo' ancora decifrare i messaggi, perche' conserva `encryptedKey` per conversazione cifrata con `MASTER_ENCRYPTION_KEY` e, nel percorso X3DH/ratchet esistente, persiste anche stato ratchet lato server;
- il frontend attuale invia ancora `text` in chiaro a `POST /api/v1/messages/:conversationId` e usa un flusso crypto separato lato socket;
- esiste gia' un onboarding E2E, ma oggi il backend conserva e riespone al client una `encryptedPrivateKey` utente, quindi il server resta nel trusted computing base della confidenzialita'.

**Questo contratto sostituisce quel modello per tutte le nuove conversazioni E2EE_V2.**

**Non modifica retroattivamente i messaggi legacy e non promette E2EE per la cronologia esistente.**

---

## 1. Obiettivo e non-obiettivi

### Obiettivo

1. Tutte le **nuove conversazioni** create in modalita' E2EE_V2 devono usare **cifratura end-to-end client-side** come default.
2. Il server deve agire come:
   - relay di ciphertext;
   - directory di **public prekey bundle**;
   - storage di **backup crittografato opaco**.
3. Il backup deve essere **opt-in** e cifrato con una **recovery key / recovery phrase controllata dall'utente**.
4. Il server **non deve mai ricevere** private key, root key, chain key, skipped keys o conversation key in chiaro.
5. Il protocollo deve separare in modo netto:
   - `LEGACY_SERVER_ENCRYPTED`
   - `E2EE_V2`

### Non-obiettivi

1. **Nessuna retro-cifratura** dei messaggi legacy.
2. Nessuna promessa di E2EE per:
   - conversazioni legacy;
   - messaggi gia' presenti nel database;
   - esportazioni storiche gia' prodotte in passato.
3. Nessuna implementazione immediata di multi-device completo nella prima milestone se aumenta il rischio operativo o crittografico.
4. Nessuna dipendenza da `MASTER_ENCRYPTION_KEY` per la decifratura del contenuto E2EE_V2.
5. Nessun tentativo di rendere invisibili al server i metadati di routing minimi.

---

## 2. Modello di minacce

### 2.1 DB compromesso

Se un attaccante ottiene l'intero database:

- puo' leggere ciphertext, metadati, dispositivi, prekey pubbliche, stato di recapito;
- **non puo'** derivare plaintext E2EE_V2 senza private key client o recovery phrase;
- puo' osservare pattern temporali, membership delle conversazioni, device graph e dimensioni approssimative dei messaggi.

### 2.2 `MASTER_ENCRYPTION_KEY` compromessa

Per E2EE_V2:

- la compromissione di `MASTER_ENCRYPTION_KEY` **non deve dare accesso ai contenuti**;
- `MASTER_ENCRYPTION_KEY` puo' continuare a proteggere solo dati server-side non E2EE, ma non deve piu' essere parte del percorso di decifratura dei messaggi E2EE_V2.

### 2.3 Server ostile o compromesso

Il server puo':

- negare servizio;
- ritardare o omettere la consegna;
- sostituire bundle pubblici se non esiste verifica out-of-band;
- fare replay di ciphertext gia' visti;
- osservare tutti i metadati di routing.

Il server **non deve** poter decifrare messaggi E2EE_V2.  
Per mitigare MITM di un server ostile servono:

- fingerprint / safety number;
- eventuale key transparency in una fase successiva.

### 2.4 Attacco replay

Un attaccante puo' reinviare lo stesso envelope. Il sistema deve:

- supportare idempotenza su `clientMessageId`;
- riconoscere replay gia' applicati;
- non corrompere lo stato ratchet.

### 2.5 Messaggi fuori ordine

Il protocollo deve accettare delivery out-of-order entro una finestra controllata tramite skipped keys.  
Messaggi troppo vecchi o oltre finestra devono fallire in modo esplicito, senza corrompere la sessione.

### 2.6 Dispositivo compromesso

Se il device dell'utente e' compromesso:

- la confidenzialita' sul quel device e' persa;
- il protocollo non puo' proteggere contro malware con accesso a key material in uso.

### 2.7 Perdita della recovery phrase

Se l'utente perde la recovery phrase:

- il backup diventa indecifrabile;
- il server non deve poterlo recuperare;
- il recupero dei contenuti dipende solo dai device ancora attivi o da backup gia' decrittati localmente.

### 2.8 Multi-device

Multi-device amplia la superficie di attacco:

- ogni device aggiuntivo e' un nuovo endpoint con proprie prekey e sessioni;
- aumenta il rischio di desincronizzazione, fan-out incompleto e revoche incoerenti.

### 2.9 Revoca dispositivo

La revoca deve impedire:

- nuova emissione di bundle per quel device;
- nuova consegna di ciphertext a quel device;
- uso di prekey residue come se il device fosse ancora attivo.

### 2.10 Metadati visibili al server

Anche in E2EE_V2 il server vede almeno:

- userId e deviceId mittente/destinatario;
- conversationId;
- timestamp;
- dimensione approssimativa del payload;
- stato consegna/lettura;
- ritmo di traffico e topologia relazionale.

Questo modello **non** nasconde metadata leakage.

---

## 3. Modello crittografico

## 3.1 Primitive consigliate

### Obbligatorie per E2EE_V2

- **X25519** per Diffie-Hellman
- **Ed25519** per firme delle signed prekey
- **HKDF-SHA-256** per tutte le derivazioni di chiave di protocollo
- **HMAC-SHA-256** per il symmetric ratchet KDF
- **AES-256-GCM** come AEAD per payload messaggio e backup
- RNG del browser / WebCrypto (`crypto.getRandomValues`)

### Motivazione

- X25519/Ed25519 sono standard de facto moderni, piu' adatti di `prime256v1` per nuovo design;
- HKDF-SHA-256 e HMAC-SHA-256 sono semplici, ben compresi e compatibili con un Double Ratchet classico;
- AES-256-GCM e' allineato a WebCrypto e alle politiche gia' usate nel backend.

### Nota di implementazione

Se il team adotta una libreria client **Signal-compatible** matura, le primitive interne della libreria diventano la fonte di verita'; questo contratto definisce il modello e il formato, non richiede reimplementazione custom della crittografia.

## 3.2 Materiale di chiave per device

Ogni device possiede:

- `identityKeyPair` - X25519 long-term identity
- `signingKeyPair` - Ed25519 long-term signing
- `signedPreKeyPair` - X25519 medium-term, firmata con `signingKeyPair`
- `oneTimePreKeyPair[]` - X25519 monouso

Il server conserva **solo la parte pubblica** e le firme necessarie.

## 3.3 X3DH

Per la bootstrap session si usa X3DH con:

- initiator identity key
- recipient identity key
- recipient signed prekey
- recipient one-time prekey opzionale

Derivazione minima:

1. verifica firma della `signedPreKey` con `signingKeyPublic`;
2. calcolo DH X3DH;
3. HKDF-SHA-256 su IKM concatenato;
4. output: `sharedSecret` iniziale;
5. il `sharedSecret` inizializza il Double Ratchet.

## 3.4 Inizializzazione Double Ratchet

Input:

- `sharedSecret` derivato via X3DH;
- `senderDeviceId`
- `recipientDeviceId`
- `conversationId`

Output iniziale:

- `rootKey`
- sending chain iniziale
- receiving chain iniziale
- contatori iniziali a zero

## 3.5 Ratchet header

Ogni messaggio E2EE_V2 deve includere:

- `ephemeralPublicKey`
- `messageIndex`
- `previousChainLength`

Il ratchet header e' metadata di protocollo, **non** segreto, quindi puo' essere conservato dal server.

## 3.6 Skipped keys

- Le skipped keys esistono **solo lato client**.
- Finestra raccomandata: massimo **1.000** skipped keys per sessione attiva.
- TTL raccomandata: eliminazione locale dopo **30 giorni** o alla chiusura della sessione, whichever comes first.
- Il server **non deve** mai ricevere o conservare skipped keys.

## 3.7 Forward secrecy e limiti

### Garantita da

- one-time prekey;
- signed prekey rotation;
- Double Ratchet per messaggio.

### Non garantita contro

- compromissione del device attivo al momento della lettura;
- server MITM senza safety-number verification;
- restore da backup rubato insieme alla recovery phrase.

---

## 4. Schema dati proposto

## 4.1 Principi

1. Tutte le nuove collection sono **backward-compatible** con l'attuale dominio.
2. Nessuna collection deve esporre campi queryable con:
   - private key
   - root key
   - chain key
   - skipped keys
   - conversation key in chiaro
3. Le sole chiavi private o stati sessione possono esistere:
   - solo sul client;
   - oppure dentro un **backup opaco cifrato**.

## 4.2 Collection `Device`

### Scopo

Registro dei device E2EE di un utente.

### Campi

| Campo | Tipo | Default | Note |
|---|---|---:|---|
| `_id` | ObjectId | - | PK Mongo |
| `deviceId` | String | - | UUIDv7/ULID, unico globale |
| `userId` | ObjectId ref `User` | - | required |
| `label` | String | `''` | nome leggibile utente |
| `platform` | String | `web` | `web`, `ios`, `android`, `desktop` |
| `protocolVersion` | String | `E2EE_V2` | enum |
| `identityKeyPublic` | String | - | X25519 public |
| `signingKeyPublic` | String | - | Ed25519 public |
| `currentSignedPreKeyId` | String | null | riferimento logico |
| `status` | String | `active` | `active`, `revoked`, `retired` |
| `isPrimary` | Boolean | `false` | per Fase 1 |
| `lastSeenAt` | Date | null | telemetria |
| `revokedAt` | Date | null | audit |
| `createdAt` | Date | auto | timestamps |
| `updatedAt` | Date | auto | timestamps |

### Indici

- unique `{ deviceId: 1 }`
- index `{ userId: 1, status: 1, createdAt: -1 }`
- unique parziale `{ userId: 1, isPrimary: 1, status: 1 }` dove `isPrimary=true` e `status='active'` per Fase 1

### Vincoli

- un device attivo per utente in Fase 1;
- `identityKeyPublic` e `signingKeyPublic` immutabili dopo registrazione;
- revoca irreversibile.

### Campi vietati

- qualunque private key
- root key
- chain key
- skipped keys

## 4.3 Collection `SignedPreKey`

### Campi

| Campo | Tipo | Default | Note |
|---|---|---:|---|
| `_id` | ObjectId | - | PK Mongo |
| `deviceId` | String | - | ref logica `Device.deviceId` |
| `keyId` | String | - | univoco per device |
| `publicKey` | String | - | X25519 public |
| `signature` | String | - | firma Ed25519 del `publicKey` |
| `status` | String | `active` | `active`, `replaced`, `expired` |
| `validFrom` | Date | now | start |
| `expiresAt` | Date | +30 giorni | rotation target |
| `replacedAt` | Date | null | audit |
| `createdAt` | Date | auto | timestamps |
| `updatedAt` | Date | auto | timestamps |

### Indici

- unique `{ deviceId: 1, keyId: 1 }`
- index `{ deviceId: 1, status: 1 }`
- index `{ expiresAt: 1 }`

### Policy di retention

- tenere `active` + ultima `replaced` per audit tecnico breve;
- purge di `expired/replaced` dopo 90 giorni.

## 4.4 Collection `OneTimePreKey`

### Campi

| Campo | Tipo | Default | Note |
|---|---|---:|---|
| `_id` | ObjectId | - | PK Mongo |
| `deviceId` | String | - | ref logica `Device.deviceId` |
| `keyId` | String | - | univoco per device |
| `publicKey` | String | - | X25519 public |
| `status` | String | `available` | `available`, `reserved`, `consumed`, `expired` |
| `reservedAt` | Date | null | reservation bundle |
| `consumedAt` | Date | null | consumo bootstrap |
| `expiresAt` | Date | +30 giorni | scadenza operativa |
| `createdAt` | Date | auto | timestamps |
| `updatedAt` | Date | auto | timestamps |

### Indici

- unique `{ deviceId: 1, keyId: 1 }`
- index `{ deviceId: 1, status: 1, createdAt: 1 }`
- index `{ status: 1, expiresAt: 1 }`

### Policy

- consumo atomico;
- reservation TTL raccomandata 10 minuti;
- replenishment quando il pool attivo scende sotto 20;
- batch upload consigliato 50-100 prekey.

## 4.5 Collection `EncryptedBackup`

### Scopo

Storage opaco del backup E2EE **opt-in**.

### Campi

| Campo | Tipo | Default | Note |
|---|---|---:|---|
| `_id` | ObjectId | - | PK Mongo |
| `backupId` | String | - | UUIDv7/ULID |
| `userId` | ObjectId ref `User` | - | required |
| `deviceId` | String | null | device che ha creato il backup |
| `status` | String | `active` | `active`, `revoked`, `deleted` |
| `backupVersion` | String | `E2EE_V2_BACKUP_1` | versioning |
| `kdf` | Object | - | vedi sotto |
| `ciphertext` | String | - | blob cifrato |
| `iv` | String | - | AEAD nonce/iv |
| `authTag` | String | - | AEAD tag |
| `metadata` | Object | `{}` | solo metadata non sensibili |
| `rotatedAt` | Date | null | audit |
| `revokedAt` | Date | null | audit |
| `createdAt` | Date | auto | timestamps |
| `updatedAt` | Date | auto | timestamps |

### `kdf`

| Campo | Tipo | Note |
|---|---|---|
| `name` | String | `argon2id` oppure `scrypt` |
| `salt` | String | random, base64url |
| `params` | Object | costi KDF espliciti |

### Metadata ammessi

- `encryptedBundleSchemaVersion`
- `createdByPlatform`
- `itemCount`
- `hasSessionArchive`

### Metadata vietati

- recovery phrase
- private key in chiaro
- root/chain/skipped keys in campi leggibili
- conversation key in chiaro

### Indici

- unique `{ backupId: 1 }`
- unique parziale `{ userId: 1, status: 1 }` dove `status='active'`
- index `{ userId: 1, updatedAt: -1 }`

### Retention

- 1 backup attivo per utente in milestone iniziale;
- rotazione sostituisce il precedente marcandolo `revoked`;
- purge hard dei backup `deleted` dopo 30 giorni, salvo vincoli legali diversi.

## 4.6 Modifiche minime a `Conversation`

### Nuovi campi

| Campo | Tipo | Default | Note |
|---|---|---:|---|
| `protocolVersion` | String | `LEGACY_SERVER_ENCRYPTED` | enum `LEGACY_SERVER_ENCRYPTED`, `E2EE_V2` |
| `participantDevices` | Map | `{}` | mappa `userId -> deviceId` per sessione attiva |
| `initiatorUserId` | String | null | initiator bootstrap |
| `initiatorDeviceId` | String | null | device initiator bootstrap |
| `responderUserId` | String | null | recipient bootstrap |
| `responderDeviceId` | String | null | device recipient bootstrap |
| `sessionState` | String | `PENDING` | `PENDING`, `ACTIVE`, `REVOKED` |

### Campi legacy da non usare in E2EE_V2

Per `protocolVersion='E2EE_V2'`, i seguenti campi devono essere considerati **non rilevanti / deprecati**:

- `encryptedKey`
- `keyVersion`
- `ephemeralPublicKey`
- `keyAgreementType`
- `ratchetState`

### Regola

Per conversazioni E2EE_V2 il server **non deve** piu' conservare chiavi di conversazione o stato ratchet server-side.

Regole aggiuntive:

- non e' ammessa nessuna conversione automatica `LEGACY_SERVER_ENCRYPTED -> E2EE_V2`;
- una conversazione E2EE_V2 non puo' essere servita dal path legacy decryptable;
- la soft delete di un messaggio non altera `participantDevices`, binding bootstrap o `sessionState`;
- la cronologia E2EE_V2 deve escludere i messaggi soft-deleted senza mutare la conversazione.

## 4.7 Modifiche minime a `Message`

### Nuovi campi

| Campo | Tipo | Default | Note |
|---|---|---:|---|
| `protocolVersion` | String | `LEGACY_SERVER_ENCRYPTED` | enum |
| `messageType` | String | null | `prekey_message`, `ratchet_message`, `legacy` |
| `clientMessageId` | String | - | idempotenza client |
| `senderUserId` | String | null | user mittente |
| `senderDeviceId` | String | null | device mittente |
| `recipientUserId` | String | null | user destinatario |
| `recipientDeviceId` | String | null | device destinatario |
| `ciphertext` | String | null | solo E2EE_V2 |
| `iv` | String | null | solo E2EE_V2 |
| `authTag` | String | null | solo E2EE_V2 |
| `ephemeralPublicKey` | String | null | ratchet header |
| `messageIndex` | Number | null | ratchet header |
| `previousChainLength` | Number | null | ratchet header |
| `bootstrapReservationId` | String | null | solo `prekey_message` |
| `usedSignedPreKeyId` | String | null | solo `prekey_message` |
| `usedOneTimePreKeyId` | String | null | opzionale, solo `prekey_message` |
| `deletedAt` | Date | null | soft delete |
| `deletedBy` | String | null | user che ha eseguito soft delete |
| `legacyLabel` | String | null | `LEGACY_SERVER_ENCRYPTED` quando applicabile |

### Indici

- unique parziale `{ conversationId: 1, clientMessageId: 1 }`
- unique parziale `{ conversationId: 1, senderDeviceId: 1, ephemeralPublicKey: 1, messageIndex: 1 }`
- index `{ conversationId: 1, createdAt: -1 }`
- index `{ conversationId: 1, protocolVersion: 1, deletedAt: 1, createdAt: -1 }`

### Regole

- per `LEGACY_SERVER_ENCRYPTED` restano validi i campi storici;
- per `E2EE_V2` il server non deve salvare plaintext;
- nessuna root key, chain key, skipped key o private key in documento `Message`;
- solo il mittente puo' eliminare il messaggio;
- la soft delete imposta `deletedAt` e `deletedBy`;
- il `ciphertext` puo' essere rimosso solo tramite retention policy esplicita e separata;
- il messaggio eliminato e' escluso da API, paginazione e realtime;
- non esiste undo/unsend;
- non esiste modifica del messaggio;
- la soft delete non altera ratchet, `messageIndex`, root key, chain key o skipped keys.

---

## 5. Contratto API

## 5.0 Regole comuni

- **Auth**: cookie JWT httpOnly esistente (`token` / `access-token`) tramite `isAuth`
- **CSRF**:
  - GET/HEAD/OPTIONS: no CSRF
  - POST/PUT/DELETE autenticati: `x-csrf-token` richiesto, double-submit cookie/header
- **Risposta API**: shape coerente con progetto:
  - `{ success: boolean, message: string, data?: any, code?: string }`
- **Content-Type**: `application/json`, salvo upload allegati cifrati in endpoint dedicato futuro
- **Rate limit**: fail closed, risposta `429`
- **Validazioni**: reject di campi proibiti, lunghezze, enum, formato base64url, UUID/ULID

## 5.1 `POST /api/v1/devices`

### Scopo

Registra un nuovo device E2EE_V2.

### Auth / CSRF

- auth richiesta
- CSRF richiesto

### Rate limiting

- 5 richieste / ora / utente

### Request JSON

```json
{
  "label": "MacBook Pro",
  "platform": "web",
  "protocolVersion": "E2EE_V2",
  "identityKeyPublic": "base64url",
  "signingKeyPublic": "base64url",
  "signedPreKey": {
    "keyId": "spk-2026-0001",
    "publicKey": "base64url",
    "signature": "base64url"
  },
  "oneTimePreKeys": [
    { "keyId": "otk-0001", "publicKey": "base64url" },
    { "keyId": "otk-0002", "publicKey": "base64url" }
  ]
}
```

### Validazioni

- nessun campo extra sensibile:
  - `privateKey`
  - `encryptedPrivateKey`
  - `rootKey`
  - `chainKey`
  - `skippedKeys`
- `oneTimePreKeys.length` tra 25 e 100
- firma `signedPreKey.signature` verificabile rispetto a `signingKeyPublic`
- `platform` in enum ammesso

### Response 201

```json
{
  "success": true,
  "message": "Device registrato",
  "data": {
    "deviceId": "dev_01K...",
    "status": "active",
    "currentSignedPreKeyId": "spk-2026-0001",
    "oneTimePreKeyCount": 50
  }
}
```

### Errori

- `400 VALIDATION_ERROR`
- `401 AUTH_REQUIRED`
- `403 FORBIDDEN`
- `409 ACTIVE_DEVICE_EXISTS` in Fase 1
- `409 DUPLICATE_KEY`
- `429 RATE_LIMITED`

## 5.2 `GET /api/v1/devices`

### Scopo

Lista device dell'utente autenticato.

### Auth / CSRF

- auth richiesta
- no CSRF

### Rate limiting

- 60 richieste / min / utente

### Response 200

```json
{
  "success": true,
  "message": "Device caricati",
  "data": [
    {
      "deviceId": "dev_01K...",
      "label": "MacBook Pro",
      "platform": "web",
      "status": "active",
      "isPrimary": true,
      "lastSeenAt": "2026-11-08T10:00:00.000Z",
      "createdAt": "2026-11-01T10:00:00.000Z"
    }
  ]
}
```

## 5.3 `DELETE /api/v1/devices/:deviceId`

### Scopo

Revoca un device.

### Auth / CSRF

- auth richiesta
- CSRF richiesto

### Rate limiting

- 10 richieste / ora / utente

### Comportamento

- marca il device come `revoked`
- revoca tutte le prekey residue
- impedisce nuove consegne verso quel `deviceId`
- non altera messaggi gia' archiviati

### Errori

- `404 DEVICE_NOT_FOUND`
- `409 CANNOT_REVOKE_LAST_ACTIVE_DEVICE` se policy attiva
- `409 DEVICE_ALREADY_REVOKED`

## 5.4 `POST /api/v1/devices/:deviceId/prekeys`

### Scopo

Ruota signed prekey e/o ricarica one-time prekey.

### Auth / CSRF

- auth richiesta
- CSRF richiesto

### Rate limiting

- 10 richieste / ora / device

### Request JSON

```json
{
  "signedPreKey": {
    "keyId": "spk-2026-0002",
    "publicKey": "base64url",
    "signature": "base64url"
  },
  "oneTimePreKeys": [
    { "keyId": "otk-0101", "publicKey": "base64url" }
  ]
}
```

### Errori specifici

- `404 DEVICE_NOT_FOUND`
- `409 DEVICE_REVOKED`
- `409 PREKEY_KEYID_REUSED`
- `422 PREKEY_SIGNATURE_INVALID`

## 5.5 `GET /api/v1/users/:userId/prekey-bundle`

### Scopo

Recupera il bundle pubblico per avviare una sessione verso il device attivo del destinatario.

### Auth / CSRF

- auth richiesta
- no CSRF

### Rate limiting

- 60 richieste / min / utente
- 10 richieste / min / coppia `(callerUserId, targetUserId)`

### Response 200

```json
{
  "success": true,
  "message": "Prekey bundle disponibile",
  "data": {
    "userId": "651...",
    "deviceId": "dev_01K...",
    "bootstrapReservationId": "res_01K...",
    "identityKeyPublic": "base64url",
    "signingKeyPublic": "base64url",
    "signedPreKey": {
      "keyId": "spk-2026-0002",
      "publicKey": "base64url",
      "signature": "base64url"
    },
    "oneTimePreKey": {
      "keyId": "otk-0101",
      "publicKey": "base64url"
    },
    "protocolVersion": "E2EE_V2"
  }
}
```

### Comportamento

- se disponibile, `oneTimePreKey` viene **reserved atomically**
- il server deve creare una bootstrap reservation single-use con:
  - `reservationId`
  - `initiatorUserId`
  - `initiatorDeviceId`
  - `responderUserId`
  - `responderDeviceId`
  - `signedPreKeyId`
  - `oneTimePreKeyId`
  - `conversationId` opzionale
  - `expiresAt`
- la reservation deve scadere dopo 10 minuti
- il bundle deve sempre includere `bootstrapReservationId`
- se il pool e' esaurito:
  - risposta `503 PREKEY_BUNDLE_UNAVAILABLE`
  - il server **non** restituisce bundle degradati
  - il server **non** crea reservation, sessione o qualunque stato bootstrap
  - il client deve riprovare successivamente

### Errori

- `404 USER_NOT_FOUND`
- `404 NO_ACTIVE_DEVICE`
- `503 PREKEY_BUNDLE_UNAVAILABLE`
- `410 DEVICE_REVOKED`
- `429 RATE_LIMITED`

## 5.6 `POST /api/v1/messages/:conversationId`

### Scopo

Invia un messaggio E2EE_V2.  
In milestone 1 supporta un solo `recipientDeviceId` attivo per utente.

### Auth / CSRF

- auth richiesta
- CSRF richiesto

### Rate limiting

- 120 richieste / min / utente
- 30 richieste / min / conversazione

### Request JSON

```json
{
  "protocolVersion": "E2EE_V2",
  "messageType": "prekey_message",
  "clientMessageId": "string",
  "conversationId": "string",
  "senderUserId": "string",
  "senderDeviceId": "string",
  "recipientUserId": "string",
  "recipientDeviceId": "string",
  "ciphertext": "base64url",
  "iv": "base64url",
  "authTag": "base64url",
  "ephemeralPublicKey": "base64url",
  "messageIndex": 0,
  "previousChainLength": 0,
  "bootstrapReservationId": "string | null",
  "usedSignedPreKeyId": "string | null",
  "usedOneTimePreKeyId": "string | null"
}
```

### Validazioni

- il server rifiuta qualunque payload contenente:
  - `text`
  - `plaintext`
  - `privateKey`
  - `rootKey`
  - `chainKey`
  - `sendingChainKey`
  - `receivingChainKey`
  - `skippedKeys`
  - `conversationKey`
- `senderUserId` deve coincidere con l'utente autenticato
- `senderDeviceId` deve appartenere all'utente autenticato ed essere `active`
- `recipientUserId` deve appartenere a un partecipante della conversazione
- `recipientDeviceId` deve appartenere a un partecipante della conversazione ed essere `active`
- `messageIndex >= 0`
- `previousChainLength >= 0`
- formato base64url valido per `ciphertext`, `iv`, `authTag`, `ephemeralPublicKey`
- per `prekey_message` sono obbligatori:
  - `bootstrapReservationId`
  - `usedSignedPreKeyId`
  - `usedOneTimePreKeyId` solo se presente nel bundle
- per `ratchet_message` `bootstrapReservationId`, `usedSignedPreKeyId` e `usedOneTimePreKeyId` non devono essere presenti oppure devono essere `null`
- il server non cifra ne' decifra E2EE_V2

### Replay / idempotenza

- stesso `clientMessageId` e stessi identificatori dedup con **identico payload**:
  - risposta `200` con `data.replayed = true`
- stessi identificatori dedup con payload diverso:
  - `409 MESSAGE_REPLAY_CONFLICT`

### Bootstrap reservation / device revocato

- il server consuma atomicamente la bootstrap reservation solo per `prekey_message`
- reservation scaduta, inesistente, gia' consumata o di altro device:
  - `409 BOOTSTRAP_RESERVATION_INVALID`
- assenza di `OneTimePreKey` disponibile:
  - `503 PREKEY_BUNDLE_UNAVAILABLE`
- se `senderDeviceId` o `recipientDeviceId` sono revocati:
  - `409 DEVICE_REVOKED` oppure `409 RECIPIENT_DEVICE_REVOKED`

### Response 201

```json
{
  "success": true,
  "message": "Messaggio accodato",
  "data": {
    "messageId": "66f...",
    "protocolVersion": "E2EE_V2",
    "messageType": "prekey_message",
    "clientMessageId": "msg_01K...",
    "createdAt": "2026-11-08T10:00:00.000Z"
  }
}
```

## 5.7 `GET /api/v1/messages/:conversationId`

### Scopo

Recupera gli envelope cifrati della conversazione.  
Il server non deve decifrare.

### Auth / CSRF

- auth richiesta
- no CSRF

### Rate limiting

- 120 richieste / min / utente

### Response 200

```json
{
  "success": true,
  "message": "Messaggi caricati",
  "data": {
    "messages": [
      {
        "messageId": "66f...",
        "protocolVersion": "E2EE_V2",
        "messageType": "prekey_message",
        "clientMessageId": "msg_01K...",
        "conversationId": "65a...",
        "senderUserId": "6511...",
        "senderDeviceId": "dev_sender_01K...",
        "recipientUserId": "6512...",
        "recipientDeviceId": "dev_recipient_01K...",
        "ciphertext": "base64url",
        "iv": "base64url",
        "authTag": "base64url",
        "ephemeralPublicKey": "base64url",
        "messageIndex": 12,
        "previousChainLength": 7,
        "bootstrapReservationId": "res_01K...",
        "usedSignedPreKeyId": "spk_01K...",
        "usedOneTimePreKeyId": "otk_01K...",
        "createdAt": "2026-11-08T10:00:00.000Z"
      }
    ],
    "nextCursor": null
  }
}
```

### Regola

- il server non decifra E2EE_V2;
- il client decifra localmente;
- la paginazione usa cursor;
- i messaggi soft-deleted sono esclusi;
- i messaggi legacy restano nel path `LEGACY_SERVER_ENCRYPTED`;
- per `LEGACY_SERVER_ENCRYPTED` il payload puo' essere servito nel formato legacy, ma deve includere `legacyLabel`;
- per `E2EE_V2` il server **non** restituisce plaintext.

## 5.8 `POST /api/v1/backup`

### Scopo

Crea o ruota il backup cifrato opt-in.

### Auth / CSRF

- auth richiesta
- CSRF richiesto

### Rate limiting

- 5 richieste / giorno / utente

### Request JSON

```json
{
  "backupVersion": "E2EE_V2_BACKUP_1",
  "deviceId": "dev_01K...",
  "recoveryKeyConfigured": true,
  "kdf": {
    "name": "argon2id",
    "salt": "base64url",
    "params": {
      "memoryKiB": 65536,
      "iterations": 3,
      "parallelism": 1
    }
  },
  "ciphertext": "base64url",
  "iv": "base64url",
  "authTag": "base64url",
  "metadata": {
    "encryptedBundleSchemaVersion": 1,
    "itemCount": 4,
    "hasSessionArchive": true
  }
}
```

### Validazioni

- nessuna recovery phrase in request
- `recoveryKeyConfigured` deve essere `true`
- nessun campo con private key in chiaro
- `kdf.name` in `argon2id | scrypt`
- `argon2id` e' la scelta primaria; `scrypt` e' solo fallback documentato
- `kdf.salt`, `iv` e `authTag` devono essere generati dal client con valori nuovi e non riutilizzati

## 5.9 `GET /api/v1/backup`

### Scopo

Recupera il backup cifrato attivo dell'utente.

### Auth / CSRF

- auth richiesta
- no CSRF

### Response 200

Il server restituisce **solo il blob opaco** e i parametri KDF necessari alla decifratura client-side.

## 5.10 `DELETE /api/v1/backup`

### Scopo

Revoca il backup attivo.

### Auth / CSRF

- auth richiesta
- CSRF richiesto

### Comportamento

- marca il backup `revoked` o `deleted`
- non tenta mai di decifrare

---

## 6. Formato messaggio E2EE V2

## 6.1 AAD obbligatori

Ogni messaggio E2EE_V2 deve autenticare esattamente i seguenti campi:

- `aadVersion`
- `protocolVersion`
- `clientMessageId`
- `messageType`
- `conversationId`
- `senderUserId`
- `senderDeviceId`
- `recipientUserId`
- `recipientDeviceId`
- `messageIndex`
- `previousChainLength`
- `ephemeralPublicKey`

Regola canonica:

- ordine di serializzazione fisso e non negoziabile:
  1. `aadVersion`
  2. `protocolVersion`
  3. `clientMessageId`
  4. `messageType`
  5. `conversationId`
  6. `senderUserId`
  7. `senderDeviceId`
  8. `recipientUserId`
  9. `recipientDeviceId`
  10. `messageIndex`
  11. `previousChainLength`
  12. `ephemeralPublicKey`
- encoding: UTF-8;
- separatore: newline singolo `\n` tra `key=value`;
- ogni campo deve essere serializzato come `key=value`;
- i campi `null` sono ammessi solo se previsti dal contratto del messaggio e devono essere serializzati esplicitamente come stringa `null`;
- e' vietato includere `ciphertext`, `iv` o `authTag` negli AAD;
- e' vietato includere `plaintext`, `privateKey`, `rootKey`, `chainKey`, `sendingChainKey`, `receivingChainKey`, `skippedKeys` o `conversationKey` negli AAD.

## 6.2 Deduplica e replay protection

Deduplica obbligatoria:

- `clientMessageId`
- `senderDeviceId`
- `ephemeralPublicKey`
- `messageIndex`

Regole:

- un duplicato con gli stessi identificatori e payload identico e' idempotente;
- un duplicato idempotente non deve avanzare il ratchet;
- un duplicato con gli stessi identificatori ma payload diverso deve essere rifiutato con `409 MESSAGE_REPLAY_CONFLICT`;
- il backend non deve consumare una seconda volta la bootstrap reservation su replay idempotente.

## 6.3 Il server NON deve ricevere

- plaintext
- conversation key
- root key
- sending chain key
- receiving chain key
- skipped keys
- private key

## 6.4 Il server PUO' conservare

- `ciphertext`
- `iv`
- `authTag`
- `senderDeviceId`
- `recipientDeviceId`
- `ephemeralPublicKey`
- `messageIndex`
- `previousChainLength`
- `protocolVersion`

---

## 7. Gestione multi-device

## 7.1 Fase 1 - un solo dispositivo attivo per utente

### Regola

- esiste un solo `Device.status='active'` per utente;
- ogni conversazione E2EE_V2 ha un solo target device per destinatario;
- il server memorizza un solo envelope per messaggio e destinatario.

### Motivazione

Riduce drasticamente:

- complessita' di session graph;
- rischio di doppie consegne incoerenti;
- bug di revoca e rotazione prekey.

## 7.2 Fase 2 - multi-device

### Estensione prevista

- piu' device attivi per utente;
- un messaggio logico produce **fan-out** di envelope per ciascun `recipientDeviceId`;
- ogni coppia `(senderDeviceId, recipientDeviceId)` mantiene sessione Double Ratchet indipendente.

### Impatto

- piu' sessioni per conversazione;
- piu' ciphertext per messaggio logico;
- revoca e replenish per-device.

### Decisione

**Non implementare multi-device nella prima milestone**.  
Prima chiudere:

- single-device robusto;
- backup;
- revoca;
- test negative e di replay.

---

## 8. Backup opt-in

## 8.1 KDF

### Raccomandazione primaria

- **Argon2id**

### Fallback

- `scrypt` dove Argon2id non sia disponibile nel runtime scelto

## 8.2 KEK derivation

- salt casuale per ogni backup
- output KEK 256 bit
- parametri KDF esplicitamente salvati nei metadata

## 8.3 AEAD

- **AES-256-GCM**

## 8.4 Cosa viene cifrato nel key bundle

Dentro il blob cifrato possono vivere:

- identity private key del device
- signing private key del device
- signed prekey private key corrente
- eventuale archivio sessioni cifrato (`sessionArchive`)
- mapping conversation/session metadata necessario al resume
- manifest dei device dell'utente

## 8.5 Cosa NON viene mai inviato in chiaro

- recovery phrase
- KEK derivata dalla recovery phrase
- private key
- session archive in chiaro
- root/chain/skipped keys in campi server leggibili

## 8.6 Perdita recovery phrase

Se la recovery phrase viene persa:

- il backup e' perso definitivamente;
- il supporto non puo' recuperarlo;
- l'utente potra' continuare solo con i device ancora in possesso delle chiavi.

## 8.7 Rotazione e revoca backup

- ogni nuovo backup puo' revocare quello precedente;
- `DELETE /api/v1/backup` elimina la possibilita' di recovery server-side;
- il backup non deve mai essere decifrato dal backend durante rotazione o revoca.

---

## 9. Migrazione legacy

## 9.1 Classificazione

- tutti i messaggi esistenti restano `LEGACY_SERVER_ENCRYPTED`
- tutte le nuove conversazioni esplicitamente abilitate usano `E2EE_V2`

## 9.2 Regola di separazione

Una conversazione deve avere **un solo protocollo attivo**:

- `LEGACY_SERVER_ENCRYPTED`
- oppure `E2EE_V2`

Non e' consentito mescolare nello stesso stream:

- messaggi E2EE_V2
- messaggi legacy server-decryptable

## 9.3 Cronologia legacy

L'utente puo':

- continuare a leggere la cronologia legacy;
- vedere etichetta protocollo / badge `legacy`;
- aprire nuove conversazioni E2EE_V2 separate.

## 9.4 Divieto di promessa retroattiva

La UI e la documentazione non devono suggerire che:

- la vecchia cronologia sia stata convertita in E2EE;
- il server non abbia mai avuto accesso ai contenuti legacy.

---

## 10. Test plan

## 10.1 Unit test

1. il client non invia private key al backend;
2. il backend rifiuta payload contenenti:
   - private key
   - root key
   - chain key
   - skipped keys
3. validazione firme signed prekey;
4. derivazione X3DH coerente tra initiator e recipient;
5. Double Ratchet:
   - encrypt/decrypt base
   - skipped keys
   - replay detection

## 10.2 Integration test

1. `POST /devices` registra solo chiavi pubbliche;
2. `GET /users/:userId/prekey-bundle` non restituisce mai private key;
3. `POST /messages/:conversationId` salva solo envelope cifrato;
4. il backend rifiuta payload con plaintext;
5. 1.000 messaggi in sequenza sono decifrabili;
6. messaggi fuori ordine sono decifrabili tramite skipped keys;
7. duplicati non corrompono lo stato;
8. rotazione prekey non invalida sessioni attive;
9. assenza di `OneTimePreKey` restituisce `503 PREKEY_BUNDLE_UNAVAILABLE` senza reservation;
10. dispositivo revocato non riceve nuovi messaggi;
11. backup illeggibile senza recovery phrase.

## 10.3 E2E test

1. onboarding device
2. recupero bundle destinatario
3. invio messaggio E2EE_V2 senza plaintext nel traffico HTTP applicativo
4. ricezione e decifratura client-side
5. refresh pagina con restore da storage locale sicuro
6. restore da backup opt-in su device nuovo

## 10.4 Negative test obbligatori

1. il backend rifiuta payload contenenti private key, chain key o root key;
2. il server non puo' decifrare un messaggio E2EE_V2 anche con accesso al DB;
3. il server non puo' decifrare un messaggio E2EE_V2 anche con accesso al DB **e** a `MASTER_ENCRYPTION_KEY`;
4. replay dello stesso `clientMessageId` non crea stato inconsistente;
5. one-time prekey consumata -> `409 PREKEY_ALREADY_CONSUMED`;
6. device revocato -> `410 DEVICE_REVOKED`;
7. assenza di `OneTimePreKey` -> `503 PREKEY_BUNDLE_UNAVAILABLE` senza bundle degradato;
8. backup senza `recoveryKeyConfigured: true` -> `400 VALIDATION_ERROR`;
9. messaggi legacy restano leggibili ma etichettati `legacy`.

---

## 11. Criterio di accettazione

**"Un attaccante con accesso completo a database, backup e MASTER_ENCRYPTION_KEY non puo' decifrare il contenuto delle conversazioni E2EE v2 senza la private key o la recovery phrase dell'utente."**

---

## 12. Rischi e decisioni aperte

## 12.1 Libreria client consigliata

### Raccomandazione

- preferire una libreria **Signal-compatible** matura, idealmente `@signalapp/libsignal-client` o equivalente audited/WASM

### Rischio

- una reimplementazione custom di X3DH + Double Ratchet aumenta in modo netto il rischio crittografico.

## 12.2 Compatibilita' browser

Da decidere:

- baseline browser support
- eventuale dipendenza da WASM
- fallback per Safari iOS meno recente

## 12.3 Storage sicuro delle chiavi nel browser

Da decidere:

- IndexedDB + wrapping key locale
- WebCrypto non-exportable keys dove possibile
- session unlock memory-only versus persistent encrypted storage

## 12.4 Recovery phrase UX

Da decidere:

- 12 parole vs 24 parole
- checksum e conferma step-by-step
- policy di re-entry e warning sulla perdita irreversibile

## 12.5 Rate limiting

Da finalizzare:

- soglie operative definitive per device, bundle fetch, message send, backup rotate

## 12.6 Metadata leakage

Resta aperto:

- usare o meno padding dei ciphertext;
- introdurre o meno batching / delayed delivery per ridurre traffic analysis.

## 12.7 Rischio di perdita accesso

Trade-off aperto:

- backup piu' completo migliora recoverability ma aumenta la sensibilita' del blob;
- backup solo long-term keys riduce blast radius ma puo' impedire accesso a sessioni vecchie o messaggi locali non riallineabili.

## 12.8 Decisioni umane richieste prima dell'implementazione

1. scegliere la libreria client crypto ufficiale;
2. confermare se milestone 1 deve essere **single-device only**;
3. confermare se il backup deve includere o no `sessionArchive` completo;
4. confermare il formato UX della recovery phrase;
5. confermare la policy di revoca dell'ultimo device attivo;
6. nessuna decisione aperta sul bundle senza one-time prekey: la policy e' **hard fail 503 PREKEY_BUNDLE_UNAVAILABLE**;
7. confermare la baseline browser/WASM supportata.

---

## Sintesi architetturale

La proposta V2 elimina il backend dal percorso di decifratura dei messaggi nuovi:

- niente piu' conversation key server-decryptable per E2EE_V2;
- niente piu' stato ratchet lato server;
- server limitato a ciphertext, metadata di routing e bundle pubblici;
- backup solo opaco, opt-in, cifrato con recovery key dell'utente;
- netta separazione tra `LEGACY_SERVER_ENCRYPTED` e `E2EE_V2`.

Questo e' il minimo necessario per rendere vera la promessa di E2EE anche in caso di compromissione di database e `MASTER_ENCRYPTION_KEY`.
