export default {
  settings: {
    title: 'Impostazioni',
    loading: 'Caricamento impostazioni...',
    loginRequired: 'Accedi per modificare le impostazioni',
    tabs: {
      profile: 'Profilo',
      privacy: 'Privacy',
      notifications: 'Notifiche',
      preferences: 'Preferenze',
      account: 'Account',
      language: 'Lingua'
    }
  },
  language: {
    title: 'Lingua',
    subtitle: 'Scegli la lingua dell\'interfaccia',
    platformLabel: 'Lingua della Piattaforma',
    saved: 'Lingua salvata correttamente',
    saving: 'Salvataggio in corso...',
    error: 'Errore durante il salvataggio della lingua',
    options: {
      it: 'Italiano',
      en: 'English',
      es: 'Español',
      fr: 'Français'
    }
  },
  navbar: {
    home: 'Home',
    explore: 'Esplora',
    messages: 'Messaggi',
    notifications: 'Notifiche',
    profile: 'Profilo',
    settings: 'Impostazioni',
    logout: 'Esci',
    create_post: 'Nuovo Post',
    favorites: 'Preferiti',
    topics: 'Argomenti'
  },
  feed: {
    relevant: 'Rilevanti',
    friends: 'Amici',
    newThread: 'Nuovo thread',
    media: 'Media',
    topic: 'Topic',
    resetFilters: 'Reset filtri',
    noFriendsContent: 'Nessun contenuto dagli amici trovato.',
    noRelevantContent: 'Nessun thread rilevante trovato.',
    seenAll: 'Hai visto tutto',
    createPost: 'Crea Post',
    visibleInThreads: 'Visibile in {{count}} thread',
    publicGeneral: 'Pubblico - Generale',
    titleFor: 'Titolo per',
    thinking: 'A cosa stai pensando, {{username}}?',
    createPoll: 'Crea Sondaggio',
    yourQuestion: 'La tua domanda',
    option: 'Opzione',
    addOption: 'Aggiungi opzione',
    deadline: 'Scadenza',
    answerType: 'Tipo risposta',
    pollTypes: {
      text: 'Testo',
      multiple: 'Scelta multipla',
      scale: 'Scala 1-5'
    },
    errors: {
      fileTooLarge: 'File troppo grande (max 50MB)',
      unsupportedFormat: 'Formato non supportato'
    },
    pollQuestionError: 'Inserisci una domanda',
    pollOptionError: 'Le opzioni non possono essere vuote',
    pollDeadlineError: 'La scadenza deve essere nel futuro',
    createPostError: 'Errore creazione post',
    categories: {
      insight: 'Insight',
      integrazione: 'Integrazione',
      visione: 'Visione',
      domanda: 'Domanda',
      fonte: 'Fonte',
      thread: 'Thread'
    }
  },
  threadModal: {
    title: 'Seleziona Thread',
    errorLoading: 'Impossibile caricare i thread.',
    noSubscriptions: 'Non sei iscritto a nessun thread.',
    unknownUser: 'Utente sconosciuto'
  },
  common: {
    save: 'Salva',
    cancel: 'Annulla',
    delete: 'Elimina',
    edit: 'Modifica',
    loading: 'Caricamento...',
    error: 'Errore',
    success: 'Successo',
    confirm: 'Conferma',
    back: 'Indietro',
    backHome: 'Torna alla Home',
    search: 'Cerca',
    noResults: 'Nessun risultato',
    seeAll: 'Vedi tutti',
    required: 'Obbligatorio',
    optional: 'Opzionale',
    views: 'Visualizzazioni',
    posted_by: 'Pubblicato da',
    date_format: '{{date}} alle {{time}}'
  },
  auth: {
    login: 'Accedi',
    signup: 'Registrati',
    logout: 'Esci',
    email: 'Email',
    password: 'Password',
    username: 'Username',
    forgotPassword: 'Password dimenticata?',
    noAccount: 'Non hai un account?',
    hasAccount: 'Hai già un account?',
    welcomeBack: 'Bentornato su VYBE',
    createAccount: 'Crea il tuo account',
    invalidEmail: 'Email non valida',
    passwordTooShort: 'Password troppo breve',
    usernameTaken: 'Username già in uso',
    full_name: 'Nome Completo',
    confirm_password: 'Conferma Password',
    reset_password: 'Resetta Password',
    login_success: 'Accesso effettuato con successo',
    signup_success: 'Registrazione completata',
    logout_success: 'Logout effettuato',
    personalData: 'Dati Personali',
    passwordStrength: {
      weak: 'Debole',
      medium: 'Media',
      strong: 'Forte'
    },
    validation: {
      required: 'Campo obbligatorio',
      email_invalid: 'Email non valida',
      password_short: 'Password troppo breve (min 8 caratteri)',
      password_mismatch: 'Le password non coincidono',
      username_min: 'Username troppo corto (min 3 caratteri)',
      username_max: 'Username troppo lungo (max 20 caratteri)',
      username_pattern: 'Solo lettere, numeri e underscore',
      password_complexity: 'La password deve contenere una maiuscola e un numero'
    }
  },
  accountSecurity: {
    subtitle: 'Gestisci la tua password e l\'accesso all\'account.',
    passwordMismatch: 'Le password non coincidono',
    passwordLength: 'La password deve avere almeno 8 caratteri',
    confirmPassword: 'Conferma Password',
    twoFactor: 'Autenticazione a Due Fattori',
    twoFactorDesc: 'Proteggi il tuo account con un secondo livello di sicurezza',
    twoFactorNote: 'Usa un\'app come Google Authenticator o Aegis',
    comingSoon: null,
    twoFactorTitle: 'Autenticazione a Due Fattori (2FA)',
    enable2FA: 'Attiva Autenticazione 2FA',
    scanQR: 'Scannerizza con Google Authenticator / Aegis / Raivo:',
    enterCode: 'Inserisci il codice a 6 cifre:',
    '2faSuccess': '2FA attivato con successo!'
  },
  profileForm: {
    name: 'Nome',
    surname: 'Cognome',
    age: 'Età',
    sex: 'Sesso',
    select: 'Seleziona...',
    male: 'Uomo',
    female: 'Donna',
    other: 'Altro',
    country: 'Paese',
    profession: 'Professione',
    bio: 'Bio',
    validation: {
      nameRequired: 'Nome obbligatorio',
      nameMin: 'Nome troppo corto',
      lettersOnly: 'Solo lettere',
      surnameRequired: 'Cognome obbligatorio',
      surnameMin: 'Cognome troppo corto',
      ageRequired: 'Età obbligatoria',
      ageMin: 'Devi avere almeno 16 anni',
      ageMax: 'Età non valida',
      sexRequired: 'Sesso obbligatorio',
      countryRequired: 'Paese obbligatorio',
      bioMax: 'Bio troppo lunga (max 160 caratteri)'
    }
  },
  profile: {
    editProfile: 'Modifica Profilo',
    followers: 'Follower',
    following: 'Seguiti',
    posts: 'Post',
    bio: 'Bio',
    joinedDate: 'Iscritto dal {{date}}',
    noPostsYet: 'Nessun post ancora',
    followButton: 'Segui',
    unfollowButton: 'Non seguire più',
    messageButton: 'Messaggio',
    role: {
      m: 'Amministratore',
      f: 'Amministratrice'
    },
    location: 'Posizione',
    website: 'Sito web',
    joined: 'Iscritto',
    no_posts: 'Nessun post',
    follow: 'Segui',
    unfollow: 'Smetti di seguire',
    loadError: 'Errore nel caricamento del profilo',
    followed: 'Hai iniziato a seguire {{username}}',
    unfollowed: 'Non segui più {{username}}',
    notFound: 'Profilo non trovato'
  },
  feed: {
    newPost: 'Nuovo Post',
    placeholder: 'A cosa stai pensando?',
    like: {
      one: '{{count}} like',
      other: '{{count}} like'
    },
    comment: {
      one: '{{count}} commento',
      other: '{{count}} commenti'
    },
    share: 'Condividi',
    repost: 'Repost',
    noPostsYet: 'Nessun post nel tuo feed',
    loadMore: 'Carica altri',
    type: {
      insight: 'Insight',
      poll: 'Sondaggio',
      link: 'Link',
      thread: 'Thread'
    },
    actions: {
      like: 'Mi piace',
      unlike: 'Non mi piace più',
      comment: 'Commenta',
      share: 'Condividi',
      save: 'Salva',
      unsave: 'Rimuovi dai salvati',
      report: 'Segnala',
      delete: 'Elimina'
    },
    create: {
      title: 'Titolo',
      content: 'Contenuto',
      placeholder: 'Scrivi qualcosa...',
      submit: 'Pubblica',
      success: 'Post pubblicato!',
      cancel: 'Annulla'
    }
  },
  explore: {
    title: 'Esplora',
    trending: 'Di Tendenza',
    suggested: 'Suggeriti per te',
    searchPlaceholder: 'Cerca su VYBE',
    topics: 'Argomenti',
    people: 'Persone',
    noResults: 'Nessun risultato trovato',
    resultsFor: 'Risultati per',
    noResultsDesc: 'Nessun risultato trovato per "{{query}}"',
    resetFilters: 'Resetta filtri',
    timeRange: {
      all: 'Sempre',
      month: 'Mese',
      week: 'Settimana'
    },
    tabs: {
      similarPeople: 'Persone simili',
      discoverPeople: 'Scopri persone'
    },
    addInterests: 'Aggiungi interessi per trovare persone simili a te',
    editInterests: 'Modifica interessi'
  },
  notifications: {
    title: 'Notifiche',
    markAllRead: 'Segna tutte come lette',
    empty: 'Nessuna notifica',
    types: {
      like: 'ha messo like al tuo post',
      comment: 'ha commentato il tuo post',
      follow: 'ha iniziato a seguirti',
      mention: 'ti ha menzionato',
      repost: 'ha ripubblicato il tuo post'
    }
  },
  messages: {
    title: 'Messaggi',
    newMessage: 'Nuovo Messaggio',
    searchConversations: 'Cerca conversazioni...',
    typeMessage: 'Scrivi un messaggio...',
    send: 'Invia',
    empty: 'Nessun messaggio',
    noConversationSelected: 'Seleziona una conversazione',
    online: 'Online',
    offline: 'Offline',
    lastSeen: 'Ultimo accesso {{time}}',
    noConversationsFound: 'Nessuna conversazione trovata',
    noRecentConversations: 'Nessuna conversazione recente'
  },
  privacy: {
    title: 'Privacy',
    subtitle: 'Gestisci la tua privacy',
    publicProfile: 'Profilo Pubblico',
    publicProfileDesc: 'Chiunque può vedere i tuoi post e il tuo profilo',
    showEmail: 'Mostra Email',
    showEmailDesc: 'Mostra il tuo indirizzo email sul profilo',
    allowMessages: 'Consenti Messaggi',
    allowMessagesDesc: 'Chiunque può inviarti messaggi diretti',
    allowFollow: 'Consenti Follow',
    allowFollowDesc: 'Chiunque può seguirti'
  },
  uiPreferences: {
    title: 'Preferenze Interfaccia',
    subtitle: 'Personalizza l\'aspetto di VYBE',
    appearance: 'Aspetto',
    light: 'Chiaro',
    dark: 'Scuro',
    system: 'Sistema',
    hapticFeedback: 'Feedback Aptico',
    hapticDesc: 'Vibrazione al tocco',
    linkPreviews: 'Anteprima Link',
    linkPreviewsDesc: 'Mostra anteprima dei link nei post'
  },
  errors: {
    network: 'Errore di rete',
    unauthorized: 'Non autorizzato',
    forbidden: 'Accesso negato',
    notFound: 'Risorsa non trovata',
    serverError: 'Errore del server',
    timeout: 'Timeout della richiesta',
    unknown: 'Errore sconosciuto'
  },
  post: { // Backward compatibility mapping for schema structure
    create: {
      title: 'Titolo',
      content: 'Contenuto',
      placeholder: 'Scrivi qualcosa...',
      submit: 'Pubblica',
      success: 'Post pubblicato!',
      cancel: 'Annulla'
    },
    type: {
      insight: 'Insight',
      poll: 'Sondaggio',
      link: 'Link',
      thread: 'Thread'
    },
    actions: {
      like: 'Mi piace',
      unlike: 'Non mi piace più',
      comment: 'Commenta',
      share: 'Condividi',
      save: 'Salva',
      unsave: 'Rimuovi dai salvati',
      report: 'Segnala',
      delete: 'Elimina'
    }
  },
  nav: { // Backward compatibility
    home: 'Home',
    explore: 'Esplora',
    notifications: 'Notifiche',
    messages: 'Messaggi',
    profile: 'Profilo',
    settings: 'Impostazioni',
    create_post: 'Nuovo Post',
    favorites: 'Preferiti',
    topics: 'Argomenti'
  }
};
