# Changelog

Tutte le modifiche rilevanti di questo progetto sono documentate in questo file.

Il formato si ispira a Keep a Changelog e il progetto aderisce a Semantic Versioning.

## [Unreleased]

### Added
- Autenticazione con JWT via cookie httpOnly (signup/signin/logout, me).
- Feed globale e “seguiti”, like ai post e commenti.
- Profilo utente pubblico e follow/unfollow.
- Upload media con Multer + Cloudinary.
- Realtime con Socket.IO (aggiornamenti e notifiche di interazione).
- Sondaggi nei post con più tipologie e scadenza.
- Preferiti: salvataggio/rimozione post e pagina dedicata.
- Preview link con estrazione metadata (OGP).
- Ricerca e filtri sincronizzati con URL.
- Localizzazione UI e struttura i18n (it/en + estendibile).

### Security
- 2FA TOTP (setup, verifica, disabilitazione) lato backend e flusso UI.
- Hardening HTTP headers con Helmet.
- Rate limiting applicato agli endpoint pubblici di autenticazione.
- Sanitizzazione delle query contro NoSQL injection (express-mongo-sanitize).
- Regole di complessità password e validazioni input coerenti lato server.

<!--
Link ai confronti di versione da aggiungere al primo rilascio:
[Unreleased]: https://github.com/tuo-username/vybe/compare/vX.Y.Z...HEAD
-->

