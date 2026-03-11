import React from 'react';
import SimpleLayout from '../components/Layout/SimpleLayout';

const Privacy = () => {
  return (
    <SimpleLayout>
      <div className="prose prose-invert max-w-none">
        <div className="bg-[var(--bg-surface)] p-6 rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)]">
          <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)] mt-8">
            <strong>Privacy Policy VYBE</strong>
          </h1>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Data ultimo aggiornamento:</span> 3 marzo 2026
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            VYBE ("noi", "nostro/a" o "la piattaforma") si impegna a proteggere la privacy degli
            utenti. Questa Privacy Policy descrive come raccogliamo, utilizziamo, archiviamo e
            proteggiamo i tuoi dati personali in conformità con il Regolamento Generale sulla
            Protezione dei Dati (GDPR - Regolamento UE 2016/679) e la normativa italiana
            applicabile.
          </p>
          <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)] mt-8">
            <strong>1. Titolare del Trattamento</strong>
          </h1>
          <p className="text-[var(--text-secondary)] mb-4">
            Il Titolare del trattamento dei dati personali è:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">VYBE Social Network</span>Sede legale: [Inserire indirizzo
            completo]Partita IVA: [Inserire P.IVA]Email: privacy@vybe.socialPEC: [Inserire indirizzo
            PEC]
          </p>
          <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)] mt-8">
            <strong>2. Dati Personali Raccolti</strong>
          </h1>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>2.1 Dati Forniti Direttamente dall'Utente</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Quando ti registri e utilizzi VYBE, raccogliamo le seguenti categorie di dati personali:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Dati di registrazione</span>: username, indirizzo email,
            password (crittografata con bcryptjs)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Dati del profilo</span>: immagine del profilo, biografia,
            informazioni pubbliche che scegli di condividere
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Contenuti generati</span>: post testuali, immagini, video,
            commenti, reazioni (like)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Dati di interazione sociale</span>: lista di utenti seguiti
            (following) e follower
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>2.2 Dati Raccolti Automaticamente</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Durante l'utilizzo della piattaforma, raccogliamo automaticamente:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Dati tecnici</span>: indirizzo IP, tipo di browser, sistema
            operativo, risoluzione schermo
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Dati di utilizzo</span>: timestamp di accesso, pagine
            visitate, durata delle sessioni, interazioni con i contenuti
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Cookie e tecnologie simili</span>: identificatori di
            sessione, preferenze utente, token di autenticazione (JWT in cookie httpOnly)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Dati di connessione real-time</span>: stato online/offline
            gestito tramite Socket.IO per funzionalità di messaggistica istantanea
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>2.3 Dati Non Raccolti</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            VYBE <span className="font-bold">non raccoglie</span> le seguenti categorie di dati
            sensibili salvo esplicita e volontaria condivisione da parte dell'utente nei contenuti
            pubblicati:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Origine razziale o etnica</p>
          <p className="text-[var(--text-secondary)] mb-4">Opinioni politiche</p>
          <p className="text-[var(--text-secondary)] mb-4">Convinzioni religiose o filosofiche</p>
          <p className="text-[var(--text-secondary)] mb-4">Appartenenza sindacale</p>
          <p className="text-[var(--text-secondary)] mb-4">Dati genetici o biometrici</p>
          <p className="text-[var(--text-secondary)] mb-4">Dati relativi alla salute</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Dati relativi alla vita sessuale o all'orientamento sessuale
          </p>
          <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)] mt-8">
            <strong>3. Base Giuridica e Finalità del Trattamento</strong>
          </h1>
          <p className="text-[var(--text-secondary)] mb-4">
            I tuoi dati personali sono trattati sulla base delle seguenti basi giuridiche e per le
            seguenti finalità:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Finalità</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Base Giuridica</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Dati Trattati</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Fornitura del servizio social network</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Esecuzione del contratto (Art. 6.1.b GDPR)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Username, email, password, contenuti pubblicati
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Autenticazione e sicurezza dell'account
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Esecuzione del contratto e interesse legittimo
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Token JWT, cookies httpOnly, IP, timestamp
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Funzionalità social (follow, like, commenti)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Esecuzione del contratto</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Interazioni sociali, lista follower/following
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Comunicazioni di servizio</p>
          <p className="text-[var(--text-secondary)] mb-4">Esecuzione del contratto</p>
          <p className="text-[var(--text-secondary)] mb-4">Email, username</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Miglioramento del servizio e analisi statistiche
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Interesse legittimo (Art. 6.1.f GDPR)</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Dati di utilizzo aggregati e anonimizzati
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Adempimenti legali e protezione diritti
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Obbligo legale (Art. 6.1.c GDPR)</p>
          <p className="text-[var(--text-secondary)] mb-4">Tutti i dati necessari</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Marketing diretto (solo previo consenso esplicito)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Consenso (Art. 6.1.a GDPR)</p>
          <p className="text-[var(--text-secondary)] mb-4">Email, preferenze utente</p>
          <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)] mt-8">
            <strong>4. Modalità di Trattamento</strong>
          </h1>
          <p className="text-[var(--text-secondary)] mb-4">
            I dati personali sono trattati con strumenti elettronici e manuali, con logiche
            correlate alle finalità e comunque in modo da garantire la sicurezza e la riservatezza
            dei dati stessi.
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>4.1 Misure di Sicurezza Tecniche</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            VYBE implementa le seguenti misure di sicurezza conformi all'Art. 32 GDPR:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Crittografia delle password</span>: hashing con bcryptjs
            (salt rounds configurabile)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Autenticazione sicura</span>: JWT (JSON Web Token) con
            scadenza a 7 giorni, trasmessi tramite cookie httpOnly e secure in produzione
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Protezione CORS</span>: whitelist di origini autorizzate
            configurabile tramite variabile d'ambiente
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Connessioni sicure</span>: HTTPS obbligatorio in ambiente di
            produzione
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Protezione contro attacchi comuni</span>: sanitizzazione
            input, validazione lato server, rate limiting
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Storage media sicuro</span>: immagini e video archiviati su
            Cloudinary con URL firmati e controllo accessi
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Database protetto</span>: MongoDB con autenticazione, IP
            whitelisting, connessioni TLS
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Isolamento dati</span>: separazione logica tra ambienti di
            sviluppo, test e produzione
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>4.2 Misure Organizzative</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Accesso ai dati personali limitato al personale autorizzato con necessità di conoscenza
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Formazione periodica del personale sulle policy di data protection
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Procedure di backup regolari con cifratura
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Logging e monitoraggio degli accessi ai sistemi
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Contratti di Data Processing Agreement con fornitori terzi (Responsabili del
            trattamento)
          </p>
          <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)] mt-8">
            <strong>5. Condivisione dei Dati e Destinatari</strong>
          </h1>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>5.1 Destinatari Interni</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            I tuoi dati personali sono accessibili esclusivamente al personale autorizzato di VYBE
            che necessita di accedervi per le finalità specificate.
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>5.2 Responsabili Esterni del Trattamento</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            VYBE si avvale dei seguenti fornitori terzi qualificati come Responsabili del
            Trattamento ai sensi dell'Art. 28 GDPR:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Fornitore</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Servizio</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Finalità</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Cloudinary (USA/EU)</p>
          <p className="text-[var(--text-secondary)] mb-4">Storage media cloud</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Archiviazione e delivery di immagini e video
          </p>
          <p className="text-[var(--text-secondary)] mb-4">MongoDB Atlas (EU)</p>
          <p className="text-[var(--text-secondary)] mb-4">Database-as-a-Service</p>
          <p className="text-[var(--text-secondary)] mb-4">Archiviazione dati utenti e contenuti</p>
          <p className="text-[var(--text-secondary)] mb-4">[Hosting Provider]</p>
          <p className="text-[var(--text-secondary)] mb-4">Hosting infrastruttura</p>
          <p className="text-[var(--text-secondary)] mb-4">Erogazione del servizio web</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Tutti i fornitori terzi sono selezionati sulla base di garanzie adeguate di conformità
            GDPR e sono vincolati da Data Processing Agreement che garantiscono misure di sicurezza
            appropriate.
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>5.3 Trasferimenti Extra-UE</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Alcuni dei nostri fornitori potrebbero essere localizzati al di fuori dello Spazio
            Economico Europeo (SEE). In tal caso, garantiamo che i trasferimenti avvengano sulla
            base di:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Clausole contrattuali standard approvate dalla Commissione Europea (Art. 46 GDPR)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Decisioni di adeguatezza della Commissione Europea per Paesi terzi (Art. 45 GDPR)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Meccanismi certificati come Privacy Shield (se applicabile) o equivalenti
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>5.4 Autorità e Obblighi Legali</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            I dati personali potranno essere comunicati ad autorità pubbliche (forze dell'ordine,
            autorità giudiziarie) quando richiesto per adempimenti di legge o ordini dell'autorità.
          </p>
          <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)] mt-8">
            <strong>6. Tempo di Conservazione dei Dati</strong>
          </h1>
          <p className="text-[var(--text-secondary)] mb-4">
            I dati personali sono conservati per il tempo strettamente necessario alle finalità per
            cui sono stati raccolti:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Categoria di Dati</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Periodo di Conservazione</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Dati dell'account attivo</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Per tutta la durata del rapporto contrattuale
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Contenuti pubblicati (post, commenti)</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Fino a cancellazione da parte dell'utente o chiusura account
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Dati di log e sicurezza</p>
          <p className="text-[var(--text-secondary)] mb-4">12 mesi dalla raccolta</p>
          <p className="text-[var(--text-secondary)] mb-4">Dati di account cancellato</p>
          <p className="text-[var(--text-secondary)] mb-4">
            30 giorni dalla richiesta di cancellazione (backup di sicurezza), poi cancellazione
            definitiva
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Dati necessari per obblighi legali</p>
          <p className="text-[var(--text-secondary)] mb-4">
            10 anni o come previsto dalla normativa fiscale/civilistica italiana
          </p>
          <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)] mt-8">
            <strong>7. Diritti dell'Interessato</strong>
          </h1>
          <p className="text-[var(--text-secondary)] mb-4">
            In conformità agli Articoli 15-22 del GDPR, hai i seguenti diritti riguardo ai tuoi dati
            personali:
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>7.1 Diritto di Accesso (Art. 15 GDPR)</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Hai il diritto di ottenere conferma che sia o meno in corso un trattamento di dati
            personali che ti riguardano e, in tal caso, di ottenere l'accesso ai dati e alle
            seguenti informazioni: finalità, categorie, destinatari, periodo di conservazione,
            origine dei dati.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Come esercitarlo:</span> Invia richiesta via email a
            privacy@vybe.social. Ti forniremo copia dei dati in formato elettronico strutturato
            entro 30 giorni.
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>7.2 Diritto di Rettifica (Art. 16 GDPR)</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Hai il diritto di ottenere la rettifica dei dati personali inesatti o l'integrazione dei
            dati incompleti.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Come esercitarlo:</span> Accedi alle impostazioni del
            profilo per modificare direttamente username, email, immagine profilo e biografia,
            oppure contatta privacy@vybe.social per dati non modificabili autonomamente.
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>7.3 Diritto alla Cancellazione ("Diritto all'Oblio") (Art. 17 GDPR)</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Hai il diritto di ottenere la cancellazione dei dati personali quando:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            I dati non sono più necessari rispetto alle finalità
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Revochi il consenso e non sussiste altra base giuridica
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Ti opponi al trattamento e non sussistono motivi legittimi prevalenti
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            I dati sono stati trattati illecitamente
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            La cancellazione è necessaria per adempiere un obbligo legale
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Come esercitarlo:</span> Accedi a Impostazioni &gt; Account
            &gt; "Elimina Account" oppure invia richiesta formale a privacy@vybe.social. La
            cancellazione sarà completata entro 30 giorni.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Nota:</span> Alcuni dati potrebbero essere conservati per
            obblighi legali (es. dati fiscali) o per difesa di diritti in sede giudiziaria.
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>7.4 Diritto di Limitazione del Trattamento (Art. 18 GDPR)</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Hai il diritto di ottenere la limitazione del trattamento quando:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Contesti l'esattezza dei dati (per il periodo necessario alla verifica)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Il trattamento è illecito ma ti opponi alla cancellazione
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            I dati sono necessari per accertare, esercitare o difendere un diritto in sede
            giudiziaria
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Hai presentato opposizione al trattamento (in attesa della verifica)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Come esercitarlo:</span> Contatta privacy@vybe.social
            specificando la motivazione.
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>7.5 Diritto alla Portabilità dei Dati (Art. 20 GDPR)</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Hai il diritto di ricevere i dati personali che ti riguardano in formato strutturato, di
            uso comune e leggibile da dispositivo automatico, e di trasmetterli a un altro titolare
            del trattamento.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Come esercitarlo:</span> Contatta privacy@vybe.social. Ti
            forniremo i dati in formato JSON entro 30 giorni.
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>7.6 Diritto di Opposizione (Art. 21 GDPR)</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Hai il diritto di opporti in qualsiasi momento al trattamento dei tuoi dati personali
            basato su interesse legittimo (Art. 6.1.f GDPR) per motivi connessi alla tua situazione
            particolare.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Come esercitarlo:</span> Contatta privacy@vybe.social
            specificando la finalità del trattamento a cui ti opponi.
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>7.7 Diritto di Revoca del Consenso</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Quando il trattamento è basato sul consenso, hai il diritto di revocarlo in qualsiasi
            momento senza pregiudicare la liceità del trattamento basata sul consenso prestato prima
            della revoca.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Come esercitarlo:</span> Accedi a Impostazioni &gt; Privacy
            &gt; Gestione Consensi, oppure contatta privacy@vybe.social.
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>7.8 Diritto di Proporre Reclamo</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Hai il diritto di proporre reclamo all'Autorità di controllo competente:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Garante per la Protezione dei Dati Personali</span>Piazza
            Venezia, 11 - 00187 RomaTel: +39 06.696771Fax: +39 06.69677.3785Email:
            garante@gpdp.itPEC: protocollo@pec.gpdp.itWeb: www.garanteprivacy.it
          </p>
          <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)] mt-8">
            <strong>8. Cookie Policy</strong>
          </h1>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>8.1 Cosa Sono i Cookie</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            I cookie sono piccoli file di testo memorizzati sul tuo dispositivo quando visiti un
            sito web. Utilizziamo cookie essenziali per il funzionamento della piattaforma e cookie
            analitici per migliorare il servizio.
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>8.2 Cookie Utilizzati</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Nome Cookie</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Tipologia</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Finalità</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Durata</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">token</p>
          <p className="text-[var(--text-secondary)] mb-4">Tecnico essenziale</p>
          <p className="text-[var(--text-secondary)] mb-4">Autenticazione utente (JWT)</p>
          <p className="text-[var(--text-secondary)] mb-4">7 giorni</p>
          <p className="text-[var(--text-secondary)] mb-4">session_id</p>
          <p className="text-[var(--text-secondary)] mb-4">Tecnico essenziale</p>
          <p className="text-[var(--text-secondary)] mb-4">Gestione sessione Socket.IO</p>
          <p className="text-[var(--text-secondary)] mb-4">Sessione</p>
          <p className="text-[var(--text-secondary)] mb-4">cookie_consent</p>
          <p className="text-[var(--text-secondary)] mb-4">Tecnico essenziale</p>
          <p className="text-[var(--text-secondary)] mb-4">Memorizzazione preferenze cookie</p>
          <p className="text-[var(--text-secondary)] mb-4">12 mesi</p>
          <p className="text-[var(--text-secondary)] mb-4">_ga, _gid</p>
          <p className="text-[var(--text-secondary)] mb-4">Analitico (Google Analytics)</p>
          <p className="text-[var(--text-secondary)] mb-4">Analisi statistiche aggregate</p>
          <p className="text-[var(--text-secondary)] mb-4">2 anni</p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>8.3 Gestione Cookie</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Cookie Tecnici Essenziali:</span> Sono necessari per il
            funzionamento della piattaforma (autenticazione, sicurezza). Non richiedono consenso
            preventivo ai sensi dell'Art. 122 Codice Privacy italiano.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Cookie Analitici:</span> Utilizziamo Google Analytics per
            raccogliere dati statistici aggregati e anonimi sull'utilizzo della piattaforma. Questi
            cookie richiedono il tuo consenso esplicito.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Come Gestire i Cookie:</span> Puoi gestire le preferenze sui
            cookie tramite il banner visualizzato al primo accesso o tramite Impostazioni &gt;
            Privacy &gt; Gestione Cookie. Puoi anche configurare il tuo browser per rifiutare tutti
            i cookie, ma questo potrebbe limitare alcune funzionalità del servizio.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Per disabilitare Google Analytics: https://tools.google.com/dlpage/gaoptout
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>8.4 Cookie di Terze Parti</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            La piattaforma integra contenuti di servizi terzi (es. Cloudinary per media hosting) che
            potrebbero installare propri cookie. Ti invitiamo a consultare le rispettive Privacy
            Policy:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Cloudinary: https://cloudinary.com/privacy
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Socket.IO: https://socket.io/privacy/</p>
          <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)] mt-8">
            <strong>9. Minorenni</strong>
          </h1>
          <p className="text-[var(--text-secondary)] mb-4">
            VYBE è destinato esclusivamente a{' '}
            <span className="font-bold">utenti maggiori di 16 anni</span>. Non raccogliamo
            consapevolmente dati personali di minori di 16 anni. Se veniamo a conoscenza di aver
            raccolto dati di un minore senza consenso genitoriale, procederemo immediatamente alla
            cancellazione dell'account e dei dati correlati.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Se sei un genitore o tutore legale e ritieni che tuo figlio minorenne abbia fornito dati
            personali a VYBE, contattaci immediatamente a privacy@vybe.social.
          </p>
          <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)] mt-8">
            <strong>10. Modifiche alla Privacy Policy</strong>
          </h1>
          <p className="text-[var(--text-secondary)] mb-4">
            Ci riserviamo il diritto di modificare questa Privacy Policy in qualsiasi momento per
            conformarci a variazioni normative o miglioramenti del servizio. Le modifiche
            sostanziali saranno comunicate agli utenti tramite:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Notifica in-app con banner informativo
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Email all'indirizzo registrato (per modifiche significative)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Pubblicazione della nuova versione con evidenziazione delle modifiche
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Ti invitiamo a consultare periodicamente questa pagina per rimanere aggiornato. La data
            di ultimo aggiornamento è sempre indicata in testa al documento.
          </p>
          <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)] mt-8">
            <strong>11. Contatti per la Privacy</strong>
          </h1>
          <p className="text-[var(--text-secondary)] mb-4">
            Per qualsiasi richiesta, domanda o esercizio dei tuoi diritti relativi alla protezione
            dei dati personali, puoi contattarci:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Email:</span> privacy@vybe.social
            <span className="font-bold">PEC:</span> [Inserire indirizzo PEC]
            <span className="font-bold">Indirizzo postale:</span> [Inserire indirizzo completo]
            <span className="font-bold">Telefono:</span> [Inserire numero]
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Risponderemo a tutte le richieste entro <span className="font-bold">30 giorni</span>{' '}
            dalla ricezione, come previsto dall'Art. 12 GDPR. In casi particolarmente complessi, il
            termine potrà essere prorogato di ulteriori 60 giorni, previa comunicazione motivata.
          </p>
          <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)] mt-8">
            <strong>12. Data Protection Officer (DPO)</strong>
          </h1>
          <p className="text-[var(--text-secondary)] mb-4">
            [Se previsto per legge o per politica aziendale]
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Data Protection Officer:</span> [Nome DPO]
            <span className="font-bold">Email DPO:</span> dpo@vybe.social
            <span className="font-bold">PEC DPO:</span> [Inserire PEC DPO]
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Dichiarazione di Conformità GDPR</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Questa Privacy Policy è stata redatta in conformità al Regolamento (UE) 2016/679 (GDPR),
            al Decreto Legislativo 30 giugno 2003 n. 196 (Codice Privacy italiano) come modificato
            dal D.Lgs. 101/2018, alle Linee Guida del Garante per la Protezione dei Dati Personali
            italiano e alle Linee Guida dell'European Data Protection Board (EDPB).
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Versione documento:</span> 1.0
            <span className="font-bold">Data di entrata in vigore:</span> 3 marzo 2026
          </p>
        </div>
      </div>
    </SimpleLayout>
  );
};

export default Privacy;
