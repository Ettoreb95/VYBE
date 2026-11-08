# VYBE E2EE V2 Phase 2 Implementation Plan

## Contesto operativo e vincoli reali

Questo piano definisce la Fase 2 di E2EE v2: integrazione del Double Ratchet client-side con messaggi persistiti e consegna realtime via socket.

Il piano e' ancorato allo stato attuale del codice:

- `backend/services/message.service.js` oggi puo' ancora creare chiavi conversazione server-decryptable, decifrare messaggi lato server e persistere stato ratchet sul server.
- `backend/socket/handlers/chat.js` oggi prova a decifrare il payload prima di rilanciarlo.
- `frontend/src/pages/Messages.jsx` oggi invia ancora `text` in chiaro su `POST /api/v1/messages/:conversationId` e usa un flusso socket separato e incoerente con gli eventi ascoltati.
- `frontend/src/redux/messagesSlice.js` e il socket attuale deduplicano solo per `_id`, non per `clientMessageId` o tripla ratchet.
- Fase 1 ha gia' introdotto `Device`, `SignedPreKey`, `OneTimePreKey` ed `EncryptedBackup`, con fail-hard su assenza di OTK (`503 PREKEY_BUNDLE_UNAVAILABLE`).

Conseguenza architetturale: la Fase 2 deve introdurre un percorso E2EE_V2 separato dal legacy, senza riutilizzare le parti server-side decryptable del path attuale.

## 1. Obiettivo della Fase 2

1. Le nuove conversazioni E2EE_V2 devono essere create e operate con cifratura e decifratura esclusivamente client-side.
2. Il server deve agire come relay e persistence layer di envelope opachi.
3. HTTP e Socket.IO devono trasportare lo stesso envelope E2EE_V2.
4. Per E2EE_V2 il server non deve mai ricevere plaintext, conversation key, root key, chain key, skipped keys o private key.
5. Non deve esistere nessun fallback server-decryptable per E2EE_V2.
6. I messaggi e le conversazioni legacy devono restare invariati e marcati `LEGACY_SERVER_ENCRYPTED`.

## 2. Flusso end-to-end

### 2.1 Registrazione device

1. Il client registra il device con `POST /api/v1/devices`.
2. Il payload include solo chiavi pubbliche: `identityKeyPublic`, `signingKeyPublic`, `signedPreKey`, `oneTimePreKeys`.
3. Il backend crea il `Device`, salva la signed prekey attiva, salva il pool di one-time prekeys e restituisce `deviceId`.
4. Il client memorizza localmente le private key e lo stato iniziale del device; il server non vede mai private key.

### 2.2 Pubblicazione prekey

1. Il client ruota periodicamente signed prekey e OTK con `POST /api/v1/devices/:deviceId/prekeys`.
2. Il backend accetta solo materiale pubblico e firme valide.
3. Se il device e' revocato, la rotazione fallisce con `409 DEVICE_REVOKED`.

### 2.3 Creazione conversazione E2EE_V2

1. L'utente A crea o apre una nuova conversazione con B.
2. Il client chiama l'endpoint conversazione esistente in modalita' estesa E2EE_V2.
3. Il backend crea una `Conversation` con `protocolVersion='E2EE_V2'`, senza `encryptedKey`, senza `ratchetState`, senza chiavi server-side.
4. La conversazione viene creata solo come contenitore di routing e storicizzazione envelope.

### 2.4 Recupero prekey bundle

1. Il client A recupera il bundle del device attivo di B via `GET /api/v1/users/:userId/prekey-bundle`.
2. Il backend restituisce `deviceId`, `identityKeyPublic`, `signingKeyPublic`, signed prekey e una OTK riservata.
3. Se B non ha una OTK disponibile: `503 PREKEY_BUNDLE_UNAVAILABLE`.
4. Se il device di B e' revocato: `410 DEVICE_REVOKED`.

### 2.5 Bootstrap X3DH

1. Il client A verifica la firma della signed prekey di B.
2. Il client A genera una ephemeral key pair locale.
3. Il client A esegue X3DH usando:
   - identity private key di A
   - ephemeral private key di A
   - identity public key di B
   - signed prekey public di B
   - one-time prekey public di B
4. Dal risultato X3DH il client A deriva il secret iniziale della sessione.
5. Il client A prepara il primo envelope `prekey_message`.

### 2.6 Inizializzazione Double Ratchet

1. Il client A inizializza la sessione Double Ratchet locale.
2. Il client B, alla ricezione del `prekey_message`, ricostruisce lo stesso secret X3DH usando le proprie private key locali e inizializza la sessione Double Ratchet.
3. Da quel momento tutti i messaggi successivi usano `ratchet_message`.
4. Nessuno stato ratchet viene salvato dal server.

### 2.7 Invio messaggio

1. Il client cifra il plaintext localmente.
2. Il client costruisce AAD canoniche.
3. Il client invia al backend lo stesso envelope che vuole consegnare via socket.
4. Il primo messaggio della sessione usa `messageType='prekey_message'`.
5. Tutti i successivi usano `messageType='ratchet_message'`.

### 2.8 Persistenza envelope

1. Il backend valida appartenenza alla conversazione, device attivo, shape del payload e policy anti-replay.
2. Il backend non decifra.
3. Il backend salva solo metadata e blob opaco del messaggio.
4. Il backend deduplica prima per `clientMessageId`, poi per `(conversationId, senderDeviceId, ephemeralPublicKey, messageIndex)`.

### 2.9 Consegna realtime

1. Dopo la persistenza, il backend invia via socket al destinatario lo stesso envelope, senza modificarne il contenuto crittografico.
2. Se il destinatario e' offline, il backend non tenta nessuna ricifratura o fan-out alternativo: il messaggio resta disponibile via cronologia.
3. Il mittente riceve un ack di persistenza con `_id`, `clientMessageId`, `serverReceivedAt` e stato `persisted`.

### 2.10 Ricezione e decifratura

1. Il client destinatario riceve l'envelope via socket o via `GET /messages/:conversationId`.
2. Il client verifica protocol version, device binding e AAD.
3. Se `messageType='prekey_message'`, bootstrap della sessione.
4. Se `messageType='ratchet_message'`, usa la sessione locale esistente.
5. Il plaintext viene derivato solo localmente.

### 2.11 Gestione messaggi fuori ordine

1. Il client usa `messageIndex` e `previousChainLength` per riconoscere messaggi fuori ordine.
2. Le message key saltate vengono memorizzate solo nel session store locale.
3. Se l'indice in arrivo eccede il limite di skipped keys configurato, il client marca la sessione come `resync_required`.
4. Il backend non conserva skipped keys e non tenta riallineamenti.

### 2.12 Gestione skipped keys

1. Limite raccomandato: massimo 1.000 skipped keys per sessione.
2. TTL locale raccomandato: 7 giorni o fino a rotazione / revoca sessione.
3. Overflow o corruzione del session state forza nuova bootstrap con nuovo `prekey_message`.

### 2.13 Read receipt

1. Le read receipt restano metadata server-visible.
2. Il client marca come lette le entry gia' decrittate localmente.
3. Il backend aggiorna `readBy` senza toccare l'envelope.
4. Il socket inoltra l'evento di receipt come metadata puro.

### 2.14 Soft delete

Soft delete = tombstone server-side.

1. Solo il mittente puo' eliminare il proprio messaggio.
2. Il messaggio non viene cancellato fisicamente nella Milestone 1.
3. Il backend imposta `deletedAt` e `deletedBy`.
4. Il `ciphertext` puo' essere rimosso solo dopo una retention policy esplicita e separata.
5. Il messaggio eliminato e' escluso dalle API, dalla paginazione e dalla consegna realtime.
6. Non esiste undo/unsend.
7. Non esiste modifica del messaggio eliminato.
8. La cancellazione non altera `rootKey`, `chainKey`, `skippedKeys` o `messageIndex`.
9. La soft delete non deve compromettere la decifrabilita' degli altri messaggi.

## 3. Contratto socket E2EE_V2

## 3.1 Regole generali

- Tutti gli eventi E2EE_V2 devono usare namespace logico `e2ee:*`.
- Il backend non puo' decifrare, cifrare o ricostruire l'envelope.
- Il payload socket deve essere byte-for-byte equivalente nei campi crittografici al payload HTTP persistito.
- Gli eventi legacy esistenti (`sendMessage`, `messageRead`, `typing`, `stopTyping`) restano in uso solo per conversazioni `LEGACY_SERVER_ENCRYPTED`.

## 3.2 Eventi in entrata client -> server

### `e2ee:message:send`

```json
{
  "conversationId": "672e0db1f31d4e65e7d0b111",
  "protocolVersion": "E2EE_V2",
  "clientMessageId": "msg_01JCXYZ...",
  "messageType": "prekey_message",
  "senderUserId": "672e0db1f31d4e65e7d0b123",
  "senderDeviceId": "dev_sender_01",
  "recipientUserId": "672e0db1f31d4e65e7d0b222",
  "recipientDeviceId": "dev_recipient_01",
  "ciphertext": "base64url",
  "iv": "base64url",
  "authTag": "base64url",
  "ephemeralPublicKey": "base64url",
  "messageIndex": 0,
  "previousChainLength": 0,
  "bootstrapReservationId": "res_01JCXYZ...",
  "usedSignedPreKeyId": "spk_2026_11_08_a",
  "usedOneTimePreKeyId": "otk_2026_11_08_0001",
  "createdAtClient": "2026-11-08T10:55:00.000Z"
}
```

Per `ratchet_message`, `bootstrapReservationId`, `usedSignedPreKeyId` e `usedOneTimePreKeyId` devono essere omessi oppure valorizzati a `null`, senza usare un oggetto annidato `envelope`.

### `e2ee:receipt:read`

```json
{
  "conversationId": "672e0db1f31d4e65e7d0b111",
  "protocolVersion": "E2EE_V2",
  "readerDeviceId": "dev_recipient_01",
  "messageIds": ["67300001...", "67300002..."],
  "readAt": "2026-11-08T10:56:20.000Z"
}
```

### `e2ee:typing`

Evento opzionale di metadata, non cifrato:

```json
{
  "conversationId": "672e0db1f31d4e65e7d0b111",
  "protocolVersion": "E2EE_V2",
  "senderDeviceId": "dev_sender_01",
  "recipientDeviceId": "dev_recipient_01",
  "typing": true
}
```

## 3.3 Eventi in uscita server -> client

### `e2ee:message:ack`

```json
{
  "conversationId": "672e0db1f31d4e65e7d0b111",
  "protocolVersion": "E2EE_V2",
  "clientMessageId": "msg_01JCXYZ...",
  "messageId": "67300001...",
  "persisted": true,
  "serverReceivedAt": "2026-11-08T10:55:00.250Z"
}
```

### `e2ee:message:new`

Payload uguale a quello di `e2ee:message:send`, con in piu':

```json
{
  "messageId": "67300001...",
  "serverReceivedAt": "2026-11-08T10:55:00.250Z"
}
```

### `e2ee:receipt:read`

```json
{
  "conversationId": "672e0db1f31d4e65e7d0b111",
  "protocolVersion": "E2EE_V2",
  "readerUserId": "672e0db1f31d4e65e7d0b222",
  "readerDeviceId": "dev_recipient_01",
  "messageIds": ["67300001...", "67300002..."],
  "readAt": "2026-11-08T10:56:20.000Z"
}
```

### `e2ee:message:error`

```json
{
  "conversationId": "672e0db1f31d4e65e7d0b111",
  "clientMessageId": "msg_01JCXYZ...",
  "code": "RECIPIENT_DEVICE_REVOKED",
  "message": "Recipient device is not active",
  "retryable": false
}
```

## 3.4 Campi consentiti

Consentiti:

- `conversationId`
- `protocolVersion`
- `clientMessageId`
- `messageType`
- `senderUserId`
- `senderDeviceId`
- `recipientUserId`
- `recipientDeviceId`
- `ciphertext`
- `iv`
- `authTag`
- `ephemeralPublicKey`
- `messageIndex`
- `previousChainLength`
- `bootstrapReservationId` solo su `prekey_message`
- `usedSignedPreKeyId` solo su `prekey_message`
- `usedOneTimePreKeyId` solo su `prekey_message`
- `createdAtClient`

Vietati:

- `text`
- `plaintext`
- `conversationKey`
- `rootKey`
- `sendingChainKey`
- `receivingChainKey`
- `skippedKeys`
- `privateKey`
- `identityKeyPrivate`
- `signingKeyPrivate`
- `sessionState`

## 3.5 Deduplica

1. Deduplica primaria: `clientMessageId` unico per `(conversationId, senderDeviceId)`.
2. Deduplica secondaria: `(conversationId, senderDeviceId, ephemeralPublicKey, messageIndex)`.
3. Se arriva un duplicato con gli stessi valori e stesso ciphertext, il server risponde idempotentemente con l'ack del record esistente.
4. Se arriva un duplicato con stessi identificatori ma payload diverso, il server risponde `409 MESSAGE_REPLAY_CONFLICT`.

## 3.6 Destinatario offline

1. Il messaggio viene comunque persistito.
2. Il backend emette solo l'ack al mittente.
3. Nessuna elaborazione differita lato server oltre al fetch successivo via cronologia.
4. Alla riconnessione il client destinatario recupera gli envelope mancanti via `GET /api/v1/messages/:conversationId`.

## 3.7 Device revocato

1. Se `senderDeviceId` e' revocato, il server rifiuta il messaggio con `409 DEVICE_REVOKED`.
2. Se `recipientDeviceId` non e' piu' il device attivo della conversazione, il server rifiuta con `409 RECIPIENT_DEVICE_REVOKED`.
3. Il client mittente deve rifare bundle fetch e bootstrap verso il nuovo device attivo, se esiste.

## 3.8 Regola finale

Per E2EE_V2 non esiste nessun ramo socket che tenti `decryptConversationKey`, `decryptMessage`, `ratchetDecrypt` o logica simile lato server.

## 4. API e messaggi

## 4.1 Creazione conversazione E2EE_V2

Si estende l'endpoint esistente:

`POST /api/v1/messages/conversations/:userId`

Request:

```json
{
  "protocolVersion": "E2EE_V2",
  "senderDeviceId": "dev_sender_01"
}
```

Response:

```json
{
  "success": true,
  "message": "Conversazione pronta",
  "data": {
    "_id": "672e0db1f31d4e65e7d0b111",
    "protocolVersion": "E2EE_V2",
    "participants": ["672e0db1f31d4e65e7d0b123", "672e0db1f31d4e65e7d0b222"],
    "participantDevices": {
      "672e0db1f31d4e65e7d0b123": "dev_sender_01",
      "672e0db1f31d4e65e7d0b222": "dev_recipient_01"
    },
    "initiatorUserId": "672e0db1f31d4e65e7d0b123",
    "initiatorDeviceId": "dev_sender_01",
    "responderUserId": "672e0db1f31d4e65e7d0b222",
    "responderDeviceId": "dev_recipient_01",
    "sessionState": "PENDING",
    "createdAt": "2026-11-08T10:54:10.000Z",
    "updatedAt": "2026-11-08T10:54:10.000Z"
  }
}
```

Regole:

- una conversazione E2EE_V2 puo' essere creata solo con `protocolVersion='E2EE_V2'`;
- il backend deve valorizzare solo:
  - `participants`
  - `participantDevices`
  - `initiatorUserId`
  - `initiatorDeviceId`
  - `responderUserId`
  - `responderDeviceId`
  - `sessionState`
- alla creazione, `sessionState` deve essere `PENDING`;
- il `senderDeviceId` della request diventa `initiatorDeviceId`;
- il device attivo del destinatario al momento del bootstrap diventa `responderDeviceId`;
- se esiste gia' una conversazione E2EE_V2 con lo stesso binding coerente, il backend restituisce quella;
- se esiste solo la conversazione legacy, non deve mai essere riutilizzata;
- non e' ammessa nessuna conversione automatica `LEGACY_SERVER_ENCRYPTED -> E2EE_V2`;
- una conversazione E2EE_V2 non puo' usare il path legacy decryptable e non puo' transitare in `message.service.js` sui rami che richiedono `encryptedKey`, `keyAgreementType='server'`, `text`, `decryptConversationKey`, `decryptMessage` o `ratchetState` server-side;
- per E2EE_V2 non devono essere valorizzati `encryptedKey`, `ephemeralPublicKey`, `keyAgreementType='server'` o `ratchetState`.

## 4.2 Invio `prekey_message`

Si estende l'endpoint esistente:

`POST /api/v1/messages/:conversationId`

Flusso completo:

1. Il client mittente richiede il prekey bundle del destinatario con `GET /api/v1/users/:userId/prekey-bundle`.
2. Il server individua il `responderDeviceId` attivo, seleziona la `SignedPreKey` attiva e riserva una `OneTimePreKey` disponibile.
3. In fase di bundle fetch il server crea una `bootstrapReservation` con i seguenti campi logici:
   - `reservationId`
   - `initiatorUserId`
   - `initiatorDeviceId`
   - `responderUserId`
   - `responderDeviceId`
   - `signedPreKeyId`
   - `oneTimePreKeyId`
   - `conversationId` opzionale
   - `expiresAt`
4. La `bootstrapReservation` e' single-use, e' legata a un solo `initiatorDeviceId` e scade dopo 10 minuti.
5. Il prekey bundle restituito al client deve includere `bootstrapReservationId`, `signedPreKeyId`, `oneTimePreKeyId` se disponibile e `responderDeviceId`.
6. Il client costruisce il primo `prekey_message` usando il bundle appena ricevuto e deve includere obbligatoriamente `bootstrapReservationId`.
7. Alla ricezione del primo messaggio, il server valida che:
   - la reservation esista;
   - la reservation non sia scaduta;
   - la reservation non sia gia' stata consumata;
   - `initiatorDeviceId` del payload coincida con quello della reservation;
   - `responderDeviceId`, `usedSignedPreKeyId` e `usedOneTimePreKeyId` coincidano con i valori riservati;
   - `conversationId`, se gia' associato alla reservation, coincida con il payload.
8. Il server consuma la reservation atomicamente insieme alla persistenza del primo messaggio.
9. Dopo il consumo della reservation:
   - la `OneTimePreKey` passa a `consumed`;
   - la `SignedPreKey` resta `active` e non viene consumata;
   - la reservation viene marcata `consumed` e non puo' piu' essere riutilizzata.

Request canonica:

```json
{
  "protocolVersion": "E2EE_V2",
  "messageType": "prekey_message",
  "clientMessageId": "msg_01JCXYZ...",
  "conversationId": "672e0db1f31d4e65e7d0b111",
  "senderUserId": "672e0db1f31d4e65e7d0b123",
  "senderDeviceId": "dev_sender_01",
  "recipientUserId": "672e0db1f31d4e65e7d0b222",
  "recipientDeviceId": "dev_recipient_01",
  "ciphertext": "base64url",
  "iv": "base64url",
  "authTag": "base64url",
  "ephemeralPublicKey": "base64url",
  "messageIndex": 0,
  "previousChainLength": 0,
  "bootstrapReservationId": "res_01JCXYZ...",
  "usedSignedPreKeyId": "spk_2026_11_08_a",
  "usedOneTimePreKeyId": "otk_2026_11_08_0001"
}
```

Validazioni aggiuntive:

- `messageIndex` deve essere `0`;
- `bootstrapReservationId` e' obbligatoria;
- la reservation puo' essere consumata solo dal suo `initiatorDeviceId`;
- `recipientDeviceId` deve coincidere con il `responderDeviceId` della reservation;
- se non esiste una `OneTimePreKey` disponibile: `503 PREKEY_BUNDLE_UNAVAILABLE`;
- se la reservation e' scaduta, inesistente, gia' consumata o appartiene a un altro device: `409 BOOTSTRAP_RESERVATION_INVALID`;
- nessun fallback degradato;
- nessuna decifratura server-side.

## 4.3 Invio `ratchet_message`

Stesso endpoint, con shape:

```json
{
  "protocolVersion": "E2EE_V2",
  "messageType": "ratchet_message",
  "clientMessageId": "msg_01JCXYZ_NEXT",
  "conversationId": "672e0db1f31d4e65e7d0b111",
  "senderUserId": "672e0db1f31d4e65e7d0b123",
  "senderDeviceId": "dev_sender_01",
  "recipientUserId": "672e0db1f31d4e65e7d0b222",
  "recipientDeviceId": "dev_recipient_01",
  "ciphertext": "base64url",
  "iv": "base64url",
  "authTag": "base64url",
  "ephemeralPublicKey": "base64url",
  "messageIndex": 1,
  "previousChainLength": 0,
  "bootstrapReservationId": null,
  "usedSignedPreKeyId": null,
  "usedOneTimePreKeyId": null
}
```

Regole:

- per `ratchet_message`, `bootstrapReservationId`, `usedSignedPreKeyId` e `usedOneTimePreKeyId` devono essere assenti oppure `null`;
- non deve esistere nessun oggetto annidato `envelope`;
- il backend non deve accettare `text`, `plaintext`, `privateKey`, `rootKey`, `chainKey`, `skippedKeys` o `conversationKey` per `protocolVersion='E2EE_V2'`;
- il server conserva `ciphertext`, `iv`, `authTag` e i metadati di routing/ratchet;
- il server non cifra ne' decifra E2EE_V2;
- AAD obbligatori:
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
- la deduplica resta basata su:
  - `clientMessageId`
  - `senderDeviceId`
  - `ephemeralPublicKey`
  - `messageIndex`
- allegati E2EE_V2 devono essere inviati come blob gia' cifrati client-side e referenziati da metadata opachi;
- nessuna mutazione del payload crittografico lato server.

## 4.4 Lettura cronologia

`GET /api/v1/messages/:conversationId?cursor=<cursor>`

Response E2EE_V2:

```json
{
  "success": true,
  "message": "Messaggi caricati",
  "data": {
    "messages": [
      {
        "_id": "67300001...",
        "protocolVersion": "E2EE_V2",
        "messageType": "prekey_message",
        "clientMessageId": "msg_01JCXYZ...",
        "conversationId": "672e0db1f31d4e65e7d0b111",
        "senderUserId": "672e0db1f31d4e65e7d0b123",
        "senderDeviceId": "dev_sender_01",
        "recipientUserId": "672e0db1f31d4e65e7d0b222",
        "recipientDeviceId": "dev_recipient_01",
        "ciphertext": "base64url",
        "iv": "base64url",
        "authTag": "base64url",
        "ephemeralPublicKey": "base64url",
        "messageIndex": 0,
        "previousChainLength": 0,
        "bootstrapReservationId": "res_01JCXYZ...",
        "usedSignedPreKeyId": "spk_2026_11_08_a",
        "usedOneTimePreKeyId": "otk_2026_11_08_0001",
        "deliveredTo": [],
        "readBy": [],
        "createdAt": "2026-11-08T10:55:00.250Z",
        "updatedAt": "2026-11-08T10:55:00.250Z"
      }
    ],
    "nextCursor": "2026-11-08T10:54:00.000Z_672fff...",
    "protocolVersion": "E2EE_V2"
  }
}
```

Regola:

- la risposta API E2EE_V2 usa la stessa shape flat del payload canonico definito in `## 5.2 Message`;
- il server non decifra E2EE_V2 e il client decifra solo localmente;
- la paginazione usa `cursor`;
- i messaggi soft-deleted sono esclusi;
- i messaggi legacy restano nel path `LEGACY_SERVER_ENCRYPTED`;
- non esiste nessuna conversione automatica `LEGACY_SERVER_ENCRYPTED -> E2EE_V2`;
- per E2EE_V2 il backend restituisce solo ciphertext e metadata, mai plaintext.

## 4.5 Paginazione

1. Riutilizzare il cursore composito attuale `createdAt + _id`.
2. Ordinamento stabile per `createdAt desc, _id desc`.
3. La paginazione non deve dipendere da `messageIndex`, che e' locale alla sessione ratchet e non globale alla cronologia.

## 4.6 Soft delete

`DELETE /api/v1/messages/:conversationId/:messageId`

Per E2EE_V2 la soft delete e' definita come cancellazione logica server-side con esclusione dalle API.

Regole:

- il mittente puo' eliminare solo i propri messaggi;
- il messaggio non viene cancellato fisicamente nella Milestone 1;
- il server imposta almeno `deletedAt` e `deletedBy`;
- il contenuto cifrato puo' essere rimosso solo da una retention policy esplicita e successiva;
- nella Milestone 1 il `ciphertext` resta nel DB ma il messaggio e' escluso dalle API standard;
- non esiste undo/unsend;
- non esiste finestra di modifica del messaggio eliminato;
- `readBy`, `deliveredTo` e gli altri metadata restano separati dal contenuto cifrato;
- la cancellazione non deve compromettere l'integrita' del ratchet e non deve richiedere nessuna decifratura server-side;
- la paginazione deve escludere i messaggi eliminati;
- un messaggio eliminato non deve piu' comparire nelle risposte API.

## 4.7 Evitare regressioni sul path legacy

1. Branching esplicito su `protocolVersion`.
2. Nessuna modifica comportamentale al path `LEGACY_SERVER_ENCRYPTED`.
3. Le route legacy e socket legacy restano attive finche' la migrazione non e' completata.
4. Il nuovo percorso E2EE_V2 deve vivere in servizio e adapter dedicati, non in refactor impliciti del codice legacy.

## 5. Schema e migrazioni

## 5.1 Conversation

Modello logico `Conversation` per E2EE_V2:

- `protocolVersion: 'LEGACY_SERVER_ENCRYPTED' | 'E2EE_V2'`
- `participants: ObjectId[]`
- `participantDevices: Record<userId, deviceId>`
- `initiatorDeviceId: string`
- `responderDeviceId: string`
- `initiatorUserId: string`
- `responderUserId: string`
- `sessionState: 'PENDING' | 'ACTIVE' | 'REVOKED'`
- `createdAt`
- `updatedAt`

Regole strutturali:

- `participantDevices` mappa ogni `userId` partecipante al `deviceId` associato alla sessione E2EE_V2 corrente;
- il binding direzionale e' obbligatorio e identifica in modo stabile il bootstrap iniziale:
  - `initiatorUserId` / `initiatorDeviceId`
  - `responderUserId` / `responderDeviceId`
- il binding direzionale non autorizza inversioni implicite: se la sessione viene revocata o ricreata con un diverso pair di device, deve essere aperta una nuova conversazione E2EE_V2 o deve essere eseguita una riattivazione esplicita coerente col nuovo binding;
- per `protocolVersion='E2EE_V2'` la conversazione non deve contenere conversation key, root key, chain key, skipped key o qualunque altro stato crittografico privato;
- sono quindi vietati per E2EE_V2:
  - `encryptedKey`
  - `keyVersion`
  - `ephemeralPublicKey`
  - `keyAgreementType`
  - `e2eStatus`
  - `ratchetState`

Indici necessari:

- indice unico protocollato che permetta la coesistenza legacy/E2EE_V2, ad esempio `{ participantsKey: 1, protocolVersion: 1 }`;
- indice `{ protocolVersion: 1, updatedAt: -1 }`;
- indice `{ initiatorUserId: 1, initiatorDeviceId: 1, responderUserId: 1, responderDeviceId: 1, protocolVersion: 1 }` per lookup rapido della sessione direzionale;
- indice su `sessionState` per filtrare sessioni `PENDING`, `ACTIVE` e `REVOKED`.

Vincoli di unicita':

- per la stessa coppia di partecipanti puo' esistere al massimo una conversazione `E2EE_V2` attiva con lo stesso binding direzionale completo;
- la coesistenza tra `LEGACY_SERVER_ENCRYPTED` e `E2EE_V2` deve essere esplicitamente supportata;
- una conversazione legacy e una E2EE_V2 non devono collidere sullo stesso indice unico storico basato solo su `participantsKey`.

Regole di creazione:

- una nuova conversazione E2EE_V2 viene creata solo tramite richiesta esplicita con `protocolVersion='E2EE_V2'`;
- in fase di creazione il server valorizza `participants`, binding direzionale, `participantDevices` e `sessionState='PENDING'`;
- dopo consumo valido del primo `prekey_message`, `sessionState` passa a `ACTIVE`;
- se uno dei device associati viene revocato, `sessionState` passa a `REVOKED`.

Regole di coesistenza con `LEGACY_SERVER_ENCRYPTED`:

- se esiste una conversazione legacy tra gli stessi utenti, non deve essere riutilizzata per E2EE_V2;
- se esiste una conversazione E2EE_V2, non deve essere usata per messaggi legacy;
- non e' ammessa nessuna conversione automatica `LEGACY_SERVER_ENCRYPTED -> E2EE_V2`;
- non e' ammessa nessuna retro-cifratura della cronologia legacy.

## 5.2 Message

Shape canonica flat dell'envelope E2EE_V2:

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

Regole:

- per `prekey_message` sono obbligatori:
  - `bootstrapReservationId`
  - `usedSignedPreKeyId`
  - `usedOneTimePreKeyId` se presente nel bundle ricevuto
- per `ratchet_message` sono vietati:
  - `bootstrapReservationId`
  - `usedSignedPreKeyId`
  - `usedOneTimePreKeyId`
- campi sempre vietati:
  - `text`
  - `plaintext`
  - `privateKey`
  - `rootKey`
  - `sendingChainKey`
  - `receivingChainKey`
  - `skippedKeys`
  - `conversationKey`
- il server conserva solo `ciphertext`, `iv`, `authTag` e i metadata necessari a routing, replay protection e ratchet ordering;
- il server non riceve mai materiale crittografico privato;
- il server non decifra E2EE_V2;
- `protocolVersion`, `messageType`, `clientMessageId`, `conversationId`, `senderUserId`, `senderDeviceId`, `recipientUserId` e `recipientDeviceId` devono essere sempre persistiti come metadata di controllo.

AAD obbligatori:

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

Regola canonica AAD:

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
- `ciphertext`, `iv` e `authTag` non devono mai entrare negli AAD;
- `plaintext`, `privateKey`, `rootKey`, `chainKey`, `sendingChainKey`, `receivingChainKey`, `skippedKeys` e `conversationKey` non devono mai entrare negli AAD.

Deduplica:

- deduplica primaria basata su `clientMessageId`;
- deduplica secondaria basata su `senderDeviceId`, `ephemeralPublicKey` e `messageIndex`;
- a parita' di identificatori e payload identico, il server risponde idempotentemente;
- a parita' di identificatori ma payload diverso, il server risponde `409 MESSAGE_REPLAY_CONFLICT`.

Indici necessari:

- `{ conversationId: 1, createdAt: -1, _id: -1 }`;
- unique parziale `{ conversationId: 1, clientMessageId: 1 }` per messaggi E2EE_V2 con `clientMessageId` valorizzato;
- unique parziale `{ conversationId: 1, senderDeviceId: 1, ephemeralPublicKey: 1, messageIndex: 1 }` per messaggi E2EE_V2;
- `{ conversationId: 1, protocolVersion: 1, deletedAt: 1, createdAt: -1 }`.

Policy di retention:

- i messaggi soft-deleted restano nel DB fino alla retention policy applicabile;
- i messaggi attivi seguono la retention chat standard;
- nessun job successivo puo' arricchire il record E2EE_V2 con plaintext o chiavi.

## 6. Sicurezza

## 6.1 AAD obbligatorie per ogni messaggio AEAD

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

Regola canonica AAD:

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
- `ciphertext`, `iv` e `authTag` non devono mai entrare negli AAD;
- `plaintext`, `privateKey`, `rootKey`, `chainKey`, `sendingChainKey`, `receivingChainKey`, `skippedKeys` e `conversationKey` non devono mai entrare negli AAD.

## 6.2 Replay protection

1. Unicita' di `clientMessageId`.
2. Unicita' della tripla `(senderDeviceId, ephemeralPublicKey, messageIndex)` nel perimetro conversazione.
3. Rifiuto di messaggi con `createdAtClient` troppo vecchio o troppo nel futuro oltre una finestra configurabile.

## 6.3 Rotazione prekey

1. Sessioni gia' bootstrapate restano valide.
2. La rotazione impatta solo nuove sessioni o re-bootstrap.
3. Un `prekey_message` non puo' riferirsi a signed prekey o OTK non piu' attive.

## 6.4 Revoca device

1. Un device revocato non puo' inviare.
2. Un device revocato non puo' ricevere nuovi envelope.
3. Se l'utente destinatario registra un nuovo device attivo, il mittente deve aprire nuova sessione bootstrap verso quel device.

## 6.5 Limiti skipped keys

- massimo 1.000 skipped keys per sessione
- massimo salto `messageIndex` configurabile, raccomandato 2.000
- overflow -> `SESSION_RESYNC_REQUIRED`

## 6.6 Error handling senza leak

- nessun errore deve includere plaintext, chiavi, ciphertext completi o dettagli di verifica firma;
- error codes ammessi: `PREKEY_BUNDLE_UNAVAILABLE`, `DEVICE_REVOKED`, `RECIPIENT_DEVICE_REVOKED`, `MESSAGE_REPLAY_CONFLICT`, `SESSION_RESYNC_REQUIRED`, `INVALID_E2EE_ENVELOPE`.

## 6.7 Logging

Consentito loggare:

- `conversationId`
- `messageId`
- `clientMessageId`
- `senderDeviceId`
- `recipientDeviceId`
- `messageType`
- `messageIndex`
- codici errore

Vietato loggare:

- plaintext
- ciphertext completi
- iv completi
- authTag completi
- AAD completi
- chiavi pubbliche o private complete

## 6.8 Rate limiting

Soglie iniziali raccomandate:

- `POST /messages/:conversationId` E2EE_V2: 60/min per utente, 20/min per device su bootstrap `prekey_message`
- `GET /users/:userId/prekey-bundle`: 30/5min per coppia mittente-destinatario
- `e2ee:message:send`: 60/10s per socket, allineato al limite realtime esistente ma con codici dedicati
- `read receipt`: 120/min per device

## 7. Test plan

## 7.1 Unit test

- serializzazione e validazione AAD
- reject di campi vietati (`text`, `rootKey`, `chainKey`, `skippedKeys`, private key)
- deduplica `clientMessageId`
- deduplica tripla ratchet
- branch `prekey_message` vs `ratchet_message`
- tombstone soft delete

## 7.2 Integration test backend

- creazione conversazione `E2EE_V2` senza `encryptedKey` e senza `ratchetState`
- invio `prekey_message` persiste solo envelope opaco
- invio `ratchet_message` persiste solo envelope opaco
- `GET history` restituisce envelope e mai plaintext
- destinatario offline: persistence ok, socket delivery differita al fetch successivo
- destinatario revocato: send rifiutato
- `PREKEY_BUNDLE_UNAVAILABLE` senza OTK
- no plaintext in DB per E2EE_V2
- il server non puo' decifrare E2EE_V2 anche con `MASTER_ENCRYPTION_KEY`

## 7.3 E2E client/backend

- bootstrap completo A -> B con `prekey_message`
- 1.000 messaggi in sequenza decrittabili
- messaggi fuori ordine decrittabili tramite skipped keys
- duplicati socket/http non corrompono lo stato
- offline -> online recupera i messaggi via cronologia
- read receipt aggiornata dopo decifratura
- il mittente elimina un messaggio
- soft delete: il messaggio eliminato e' escluso da fetch, paginazione e realtime delivery; il tombstone resta server-side e non altera root key, chain key, skipped keys o message index
- il messaggio eliminato non compare in `GET /messages`
- il messaggio eliminato non compare nelle pagine successive
- il messaggio eliminato non viene consegnato via Socket
- gli altri messaggi restano decifrabili
- il ratchet non viene alterato
- legacy continua a funzionare senza cambi shape

## 7.4 Negative test obbligatori

- payload E2EE_V2 contenente `text` -> 400
- payload E2EE_V2 contenente `rootKey` / `chainKey` / `skippedKeys` -> 400
- replay con stessa tripla ratchet e ciphertext diverso -> 409
- device mittente revocato -> 409
- recipient device revocato -> 409
- assenza totale di plaintext in log applicativi e DB
- mismatch eventi socket legacy/E2EE intercettato da test contrattuale

## 8. Milestone e ordine di implementazione

## Milestone 1 - Scaffolding protocollo e migrazione schema

File coinvolti:

- `backend/models/conversation.model.js`
- `backend/models/message.model.js`
- nuova migrazione indici Mongo
- `docs/qa/CORE_FUNCTIONAL_MATRIX.md`

Test da aggiungere:

- unit/integration su default `protocolVersion`
- migration test indice `participantsKey + protocolVersion`

Criterio di completamento:

- esistono legacy ed E2EE_V2 senza collisione sugli stessi partecipanti;
- nessun record E2EE_V2 usa campi server-decryptable.

Rischi:

- collisione con indice unico storico su `participantsKey`;
- query esistenti che assumono un solo thread per coppia utenti.

## Milestone 2 - Service path dedicato E2EE_V2 lato backend

File coinvolti:

- nuovo `backend/services/e2eeMessage.service.js`
- `backend/controllers/message.controllers.js`
- `backend/routes/message.routes.js`
- `backend/services/prekey.service.js`

Test da aggiungere:

- create/open conversation E2EE_V2
- send prekey_message
- send ratchet_message
- get history senza plaintext

Criterio di completamento:

- `message.service.js` legacy non viene usato per conversazioni E2EE_V2;
- E2EE_V2 persiste envelope opachi.

Rischi:

- branching incompleto tra legacy ed E2EE_V2;
- regressioni sui controller condivisi.

## Milestone 3 - Contratto socket E2EE_V2 e riallineamento eventi

File coinvolti:

- `backend/socket/handlers/chat.js` o nuovo handler E2EE dedicato
- `frontend/src/hooks/useSocket.js`
- `frontend/src/pages/Messages.jsx`
- `frontend/src/redux/messagesSlice.js`

Test da aggiungere:

- contract test eventi `e2ee:message:*`
- test ack, offline e read receipt
- test di compatibilita' con eventi legacy ancora attivi

Criterio di completamento:

- frontend e backend usano gli stessi nomi evento;
- nessun ramo socket decifra E2EE_V2.

Rischi:

- oggi il frontend ascolta `message`/`messagesRead` mentre il backend emette `sendMessage`/`messageRead`;
- doppio invio o perdita ack in transizione.

## Milestone 4 - Session store client-side e Double Ratchet

File coinvolti:

- `frontend/src/hooks/useCrypto.js`
- `frontend/src/utils/crypto.js`
- nuovo `frontend/src/utils/e2eeSessionStore.js`
- `frontend/src/pages/Messages.jsx`

Test da aggiungere:

- bootstrap X3DH
- ratchet send/receive
- skipped keys
- resync_required

Criterio di completamento:

- il client cifra e decifra localmente l'intero flusso;
- il backend non riceve mai plaintext.

Rischi:

- storage sicuro nel browser;
- corruzione di sessione tra tab/device refresh.

## Milestone 5 - Cronologia, receipts e soft delete

File coinvolti:

- `frontend/src/redux/messagesSlice.js`
- `frontend/src/pages/Messages.jsx`
- `backend/controllers/message.controllers.js`
- nuovo service E2EE_V2

Test da aggiungere:

- paginazione con envelope
- receipt post-decrypt
- soft delete e tombstone

Criterio di completamento:

- le conversazioni E2EE_V2 sono usabili end-to-end anche dopo refresh, offline temporaneo e delete.

Rischi:

- ordine di rendering vs ordine `messageIndex`;
- divergence tra ack socket e fetch storico.

## Milestone 6 - Hardening, observability e rollout controllato

File coinvolti:

- logging / monitoring messaggi
- rate limiting config
- QA matrix
- test integration ed E2E finali

Test da aggiungere:

- 1.000 messaggi sequenziali
- no plaintext in DB/log
- server incapable of decrypt
- compatibilita' legacy

Criterio di completamento:

- criterio di sicurezza del contratto soddisfatto;
- percorso legacy invariato;
- no-go automatico se compare plaintext per E2EE_V2.

Rischi:

- falsi positivi nei log scan;
- carico socket con deduplica e ack.

## 9. Decisioni aperte

Solo decisioni che richiedono scelta umana:

1. Libreria client Double Ratchet/X3DH: adottare una libreria audited o implementazione interna wrapperizzata.
2. Storage locale delle chiavi e sessioni browser: IndexedDB + WebCrypto wrapping oppure storage piu' volatile con UX peggiorata.
3. Contenuto del backup opt-in: solo long-term keys oppure anche `sessionArchive` per recuperare cronologia non ancora riallineata.
4. Policy prodotto sulla convivenza di due thread tra gli stessi utenti: mostrare thread separati legacy/E2EE_V2 oppure migrazione UX guidata.
5. Policy di revoca dell'ultimo device attivo: blocco hard oppure revoca consentita solo se esiste backup valido o nuovo device pronto.
6. Baseline browser/WASM supportata: baseline moderna con WASM obbligatorio oppure fallback piu' ampio con compromessi UX/prestazioni.
7. Metadata leakage / padding: nessun padding iniziale oppure padding opzionale dei ciphertext per ridurre traffic analysis.

## Sintesi decisionale

- E2EE_V2 deve introdurre un path backend e socket dedicato, non un'estensione implicita del legacy decryptable.
- Il server persiste e inoltra lo stesso envelope opaco su HTTP e socket.
- La migrazione indice su `Conversation` e' obbligatoria per consentire convivenza `LEGACY_SERVER_ENCRYPTED` / `E2EE_V2`.
- La deduplica deve combinare `clientMessageId` e tripla ratchet.
- Read receipt e soft delete restano metadata server-visible, ma il contenuto resta sempre client-only.
