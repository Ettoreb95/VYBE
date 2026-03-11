import SimpleLayout from '../components/Layout/SimpleLayout';

const Terms = () => {
  return (
    <SimpleLayout>
      <div className="prose prose-invert max-w-none">
        <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)]">Termini di Servizio</h1>
        <p className="text-[var(--text-secondary)] mb-4">Ultimo aggiornamento: Marzo 2026</p>
        <div className="bg-[var(--bg-surface)] p-6 rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)]">
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>
              <span className="font-bold">TERMINI E CONDIZIONI D'USO</span>
            </strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">PIATTAFORMA VYBE</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Versione:</span> 1.0{' '}
            <span className="font-bold">Data entrata in vigore:</span> 03/03/2026{' '}
            <span className="font-bold">Ultimo aggiornamento:</span> 04/03/2026
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">1. PREMESSA E ACCETTAZIONE</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            I presenti Termini e Condizioni d'Uso ("<span className="font-bold">Termini</span>")
            regolano l'accesso e l'utilizzo della piattaforma VYBE ("
            <span className="font-bold">Piattaforma</span>", "
            <span className="font-bold">Servizio</span>"), accessibile tramite repository GitHub
            Ettoreb95/VYBE e relativi deployment[1].
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            La Piattaforma è gestita da <span className="font-bold">[NOME TITOLARE]</span> con sede
            in <span className="font-bold">[INDIRIZZO]</span>, P.IVA/C.F.{' '}
            <span className="font-bold">[CODICE]</span> ("
            <span className="font-bold">Titolare</span>", "<span className="font-bold">noi</span>").
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">
              ⚠️ Registrandoti e utilizzando VYBE, accetti integralmente i presenti Termini, la
              Privacy Policy e la Cookie Policy.
            </span>{' '}
            Se non accetti anche una sola clausola, devi cessare immediatamente l'utilizzo del
            Servizio.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">2. DEFINIZIONI</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Termine</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Definizione</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Utente</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Persona fisica registrata sulla Piattaforma mediante account personale
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Contenuto</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Post, commenti, immagini, video, dati di profilo caricati dagli Utenti
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Account</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Credenziali univoche (username, email, password) per accedere al Servizio
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Feed</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Flusso di contenuti aggregati visibili agli Utenti (globale o following)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">JWT Token</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Token di autenticazione crittografato salvato in cookie httpOnly
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Cloudinary</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Servizio terzo per hosting e gestione media (immagini/video)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Socket.IO</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Protocollo WebSocket per comunicazioni realtime (notifiche, stato online)
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>Table 1: Definizioni dei termini chiave utilizzati nel documento</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">3. REGISTRAZIONE E GESTIONE ACCOUNT</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">3.1 Requisiti di Accesso</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Per registrarti su VYBE devi:</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Avere almeno <span className="font-bold">16 anni</span> (età minima conforme GDPR Art.
            8)[2]
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Fornire dati <span className="font-bold">reali, accurati e aggiornati</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Creare una password sicura (minimo 8 caratteri)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Accettare Privacy Policy e Cookie Policy
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">3.2 Responsabilità Account</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Sei <span className="font-bold">unico responsabile</span> di tutte le attività svolte
            tramite il tuo Account. È <span className="font-bold">VIETATO</span>:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Condividere le credenziali con terzi</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Creare account falsi o impersonare altre persone/entità
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Utilizzare bot, script automatici o tecniche di scraping non autorizzate
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Rivendere, trasferire o cedere il proprio Account
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            ⚠️ In caso di accesso non autorizzato o sospetto, devi notificarci immediatamente a{' '}
            <span className="font-bold">[EMAIL SICUREZZA]</span>.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">3.3 Sospensione e Cancellazione</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Possiamo <span className="font-bold">sospendere o eliminare</span> il tuo Account senza
            preavviso in caso di:
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>Violazione dei presenti Termini</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Attività fraudolente o dannose per la Piattaforma
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Inattività superiore a <span className="font-bold">24 mesi consecutivi</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Richiesta da parte di autorità competenti
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">4. USO DELLA PIATTAFORMA</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">4.1 Servizi Offerti</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">VYBE ti permette di:</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Creare e pubblicare post con testo, immagini e video
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Commentare e mettere like ai contenuti di altri Utenti
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Seguire/smettere di seguire profili</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Visualizzare feed personalizzati (globale o following)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Ricevere notifiche in tempo reale (tramite Socket.IO)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">4.2 Condotte Vietate</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            È <span className="font-bold">SEVERAMENTE VIETATO</span> pubblicare o trasmettere
            Contenuti che:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Violino diritti di terzi (copyright, marchi, privacy)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Siano diffamatori, osceni, minacciosi o discriminatori
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Promuovano violenza, terrorismo, pedopornografia o attività illegali
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Contengano virus, malware o codice dannoso
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Costituiscano spam, phishing o truffe</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Violino normative GDPR (es. pubblicazione dati personali di terzi senza consenso)[3]
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">4.3 Moderazione</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Ci riserviamo il diritto (ma <span className="font-bold">non l'obbligo</span>) di
            monitorare, modificare o rimuovere Contenuti che violino i presenti Termini, senza
            preavviso. La rimozione non esclude azioni legali.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">5. PROPRIETÀ INTELLETTUALE</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">5.1 Licenza sui tuoi Contenuti</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Pubblicando Contenuti su VYBE, concedi al Titolare una{' '}
            <span className="font-bold">
              licenza mondiale, non esclusiva, gratuita, trasferibile e sub-licenziabile
            </span>{' '}
            per:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Utilizzare, riprodurre, modificare, adattare i Contenuti
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Distribuirli pubblicamente sulla Piattaforma
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Creare opere derivate per scopi tecnici (es. resize immagini, transcodifica video)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            📌 Questa licenza termina quando elimini definitivamente i Contenuti, salvo copie di
            backup tecniche conservate per <span className="font-bold">30 giorni</span>.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">5.2 Proprietà della Piattaforma</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Il codice sorgente, il design, il logo, i database e tutti gli elementi della
            Piattaforma sono di <span className="font-bold">proprietà esclusiva del Titolare</span>,
            protetti da:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Copyright (L. 633/1941)</p>
          <p className="text-[var(--text-secondary)] mb-4">Normativa UE sul diritto d'autore</p>
          <p className="text-[var(--text-secondary)] mb-4">Direttiva 2019/790/UE (Copyright DSM)</p>
          <p className="text-[var(--text-secondary)] mb-4">
            È vietata la riproduzione, distribuzione o reverse engineering senza autorizzazione
            scritta[4].
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">5.3 Segnalazione Violazioni Copyright (DMCA)</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Se ritieni che un Contenuto violi i tuoi diritti d'autore, invia notifica a{' '}
            <span className="font-bold">[EMAIL DMCA]</span> con:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Identificazione dell'opera protetta</p>
          <p className="text-[var(--text-secondary)] mb-4">URL del Contenuto contestato</p>
          <p className="text-[var(--text-secondary)] mb-4">Dichiarazione di buona fede</p>
          <p className="text-[var(--text-secondary)] mb-4">Firma elettronica/digitale</p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">6. LIMITAZIONI DI RESPONSABILITÀ</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">6.1 Erogazione del Servizio</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            VYBE è fornito <span className="font-bold">"AS IS"</span> (nello stato in cui si trova)
            e <span className="font-bold">"AS AVAILABLE"</span> (come disponibile).{' '}
            <span className="font-bold">NON garantiamo</span>:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Funzionamento ininterrotto o privo di errori
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Disponibilità 24/7 (sono previste manutenzioni programmate)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Assenza di bug, vulnerabilità o perdite di dati
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">6.2 Esclusioni</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Nei limiti consentiti dalla legge italiana (Codice del Consumo D.Lgs. 206/2005)[5], il
            Titolare <span className="font-bold">NON è responsabile</span> per:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Contenuti pubblicati da Utenti terzi</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Danni indiretti, incidentali o consequenziali (es. perdita di profitti, dati,
            reputazione)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Accesso non autorizzato al tuo Account dovuto a negligenza nella custodia delle
            credenziali
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Malfunzionamenti di servizi terzi (Cloudinary, MongoDB Atlas, Socket.IO)
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">6.3 Limitazione Massimale</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            La responsabilità massima aggregata del Titolare per qualsiasi reclamo è limitata a{' '}
            <span className="font-bold">€100 (cento euro)</span>.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">7. MODIFICHE E INTERRUZIONE DEL SERVIZIO</span>
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>
              <span className="font-bold">7.1 Modifiche ai Termini</span>
            </strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Possiamo aggiornare questi Termini in qualsiasi momento. Le modifiche sostanziali
            saranno notificate tramite:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Banner in-app visibile per 30 giorni</p>
          <p className="text-[var(--text-secondary)] mb-4">Email all'indirizzo registrato</p>
          <p className="text-[var(--text-secondary)] mb-4">
            L'uso continuato della Piattaforma dopo <span className="font-bold">30 giorni</span>{' '}
            dalla notifica costituisce accettazione delle modifiche[6].
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">7.2 Interruzione Servizio</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Ci riserviamo il diritto di sospendere o interrompere permanentemente VYBE con{' '}
            <span className="font-bold">90 giorni di preavviso</span> tramite notifica email.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            📦 In caso di chiusura, potrai <span className="font-bold">esportare i tuoi dati</span>{' '}
            entro 60 giorni (formato JSON/CSV).
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">8. INDENNIZZO</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Accetti di tenere indenne il Titolare, i suoi dipendenti, partner e fornitori da
            qualsiasi reclamo, danno, perdita, responsabilità, costo (incluse spese legali)
            derivanti da:
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>Violazione dei presenti Termini da parte tua</strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            Contenuti da te pubblicati che violino diritti di terzi
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Uso improprio o illegale della Piattaforma
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">9. LEGGE APPLICABILE E FORO COMPETENTE</span>
          </p>
          <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
            <strong>
              I presenti Termini sono regolati dalla{' '}
              <span className="font-bold">legge italiana</span>.
            </strong>
          </h2>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">9.1 Per Utenti Consumatori</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Per controversie tra Utenti consumatori e Titolare, è competente il{' '}
            <span className="font-bold">Foro del luogo di residenza/domicilio del consumatore</span>{' '}
            (Art. 66-bis Codice Consumo)[7].
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">9.2 Risoluzione Alternativa Controversie (ADR)</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Prima di ricorrere al giudice, puoi tentare la{' '}
            <span className="font-bold">mediazione</span> (D.Lgs. 28/2010) o rivolgerti a:
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Co.Re.Com</span> (Comitato Regionale per le Comunicazioni)
            della tua Regione
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Piattaforma ODR UE</span> per controversie online:
            https://ec.europa.eu/consumers/odr[8]
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">10. CLAUSOLA SALVATORIA E INTEGRALITÀ</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Se una clausola dei presenti Termini viene dichiarata invalida o inapplicabile, le
            restanti clausole rimangono pienamente efficaci.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            Questi Termini, insieme a Privacy Policy e Cookie Policy, costituiscono l'
            <span className="font-bold">accordo integrale</span> tra te e il Titolare relativamente
            all'uso di VYBE.
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">11. CONTATTI</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Tipologia</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Contatto</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Generale</p>
          <p className="text-[var(--text-secondary)] mb-4">[EMAIL SUPPORTO]</p>
          <p className="text-[var(--text-secondary)] mb-4">Privacy/GDPR/DPO</p>
          <p className="text-[var(--text-secondary)] mb-4">[EMAIL PRIVACY]</p>
          <p className="text-[var(--text-secondary)] mb-4">Copyright/DMCA</p>
          <p className="text-[var(--text-secondary)] mb-4">[EMAIL DMCA]</p>
          <p className="text-[var(--text-secondary)] mb-4">Sicurezza</p>
          <p className="text-[var(--text-secondary)] mb-4">[EMAIL SICUREZZA]</p>
          <p className="text-[var(--text-secondary)] mb-4">Indirizzo postale</p>
          <p className="text-[var(--text-secondary)] mb-4">[VIA, CAP, CITTÀ]</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Table 2: Canali di contatto disponibili
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">APPENDICE TECNICA</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">A. Stack Tecnologico VYBE</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Componente</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Tecnologia</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Funzione</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Frontend</p>
          <p className="text-[var(--text-secondary)] mb-4">React 18 + Vite</p>
          <p className="text-[var(--text-secondary)] mb-4">Interfaccia utente SPA</p>
          <p className="text-[var(--text-secondary)] mb-4">Backend</p>
          <p className="text-[var(--text-secondary)] mb-4">Node.js 18 + Express 4</p>
          <p className="text-[var(--text-secondary)] mb-4">API RESTful + WebSocket</p>
          <p className="text-[var(--text-secondary)] mb-4">Database</p>
          <p className="text-[var(--text-secondary)] mb-4">MongoDB + Mongoose ODM</p>
          <p className="text-[var(--text-secondary)] mb-4">Persistenza dati strutturati</p>
          <p className="text-[var(--text-secondary)] mb-4">Autenticazione</p>
          <p className="text-[var(--text-secondary)] mb-4">JWT + bcryptjs</p>
          <p className="text-[var(--text-secondary)] mb-4">Token httpOnly cookie (7gg validità)</p>
          <p className="text-[var(--text-secondary)] mb-4">Realtime</p>
          <p className="text-[var(--text-secondary)] mb-4">Socket.IO 4</p>
          <p className="text-[var(--text-secondary)] mb-4">Notifiche push, stato online</p>
          <p className="text-[var(--text-secondary)] mb-4">Media Storage</p>
          <p className="text-[var(--text-secondary)] mb-4">Cloudinary</p>
          <p className="text-[var(--text-secondary)] mb-4">Hosting immagini/video (CDN globale)</p>
          <p className="text-[var(--text-secondary)] mb-4">Upload</p>
          <p className="text-[var(--text-secondary)] mb-4">Multer</p>
          <p className="text-[var(--text-secondary)] mb-4">Gestione multipart/form-data</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Table 3: Stack tecnologico completo della piattaforma
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">B. Misure di Sicurezza Implementate</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Categoria</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">
            <span className="font-bold">Misura</span>
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Autenticazione</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Password hash bcryptjs (salt 10 rounds), JWT firmato con HS256
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Cookie</p>
          <p className="text-[var(--text-secondary)] mb-4">
            httpOnly (no access JS), Secure (HTTPS prod), SameSite=None/Lax
          </p>
          <p className="text-[var(--text-secondary)] mb-4">CORS</p>
          <p className="text-[var(--text-secondary)] mb-4">
            Whitelist domini frontend in variabile CORS_ORIGIN
          </p>
          <p className="text-[var(--text-secondary)] mb-4">Rate Limiting</p>
          <p className="text-[var(--text-secondary)] mb-4">
            [DA IMPLEMENTARE] Express-rate-limit su endpoint critici
          </p>
        </div>
      </div>
    </SimpleLayout>
  );
};

export default Terms;
