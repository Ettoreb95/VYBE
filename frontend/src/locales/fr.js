export default {
  settings: {
    title: 'Paramètres',
    loading: 'Chargement des paramètres...',
    loginRequired: 'Connectez-vous pour modifier les paramètres',
    tabs: {
      profile: 'Profil',
      privacy: 'Confidentialité',
      notifications: 'Notifications',
      preferences: 'Préférences',
      account: 'Compte',
      language: 'Langue'
    }
  },
  language: {
    title: 'Langue',
    subtitle: 'Choisir la langue de l\'interface',
    platformLabel: 'Langue de la plateforme',
    saved: 'Langue enregistrée avec succès',
    saving: 'Enregistrement...',
    error: 'Erreur lors de l\'enregistrement de la langue',
    options: {
      it: 'Italiano',
      en: 'English',
      es: 'Español',
      fr: 'Français'
    }
  },
  navbar: {
    home: 'Accueil',
    explore: 'Explorer',
    messages: 'Messages',
    notifications: 'Notifications',
    profile: 'Profil',
    settings: 'Paramètres',
    logout: 'Déconnexion',
    create_post: 'Nouveau Post',
    favorites: 'Favoris',
    topics: 'Sujets'
  },
  feed: {
    relevant: 'Pertinents',
    friends: 'Amis',
    newThread: 'Nouveau fil',
    media: 'Média',
    topic: 'Sujet',
    resetFilters: 'Réinitialiser les filtres',
    noFriendsContent: 'Aucun contenu d\'amis trouvé.',
    noRelevantContent: 'Aucun fil pertinent trouvé.',
    seenAll: 'Vous avez tout vu',
    createPost: 'Créer un message',
    visibleInThreads: 'Visible dans {{count}} fils',
    publicGeneral: 'Public - Général',
    titleFor: 'Titre pour',
    thinking: 'À quoi pensez-vous, {{username}}?',
    createPoll: 'Créer un sondage',
    yourQuestion: 'Votre question',
    option: 'Option',
    addOption: 'Ajouter une option',
    deadline: 'Date limite',
    answerType: 'Type de réponse',
    pollTypes: {
      text: 'Texte',
      multiple: 'Choix multiple',
      scale: 'Échelle 1-5'
    },
    errors: {
      fileTooLarge: 'Fichier trop volumineux (max 50Mo)',
      unsupportedFormat: 'Format non pris en charge'
    },
    pollQuestionError: 'Entrez une question',
    pollOptionError: 'Les options ne peuvent pas être vides',
    pollDeadlineError: 'La date limite doit être dans le futur',
    createPostError: 'Erreur lors de la création du message',
    categories: {
      insight: 'Insight',
      integrazione: 'Intégration',
      visione: 'Vision',
      domanda: 'Question',
      fonte: 'Source',
      thread: 'Fil'
    }
  },
  threadModal: {
    title: 'Sélectionner un fil',
    errorLoading: 'Impossible de charger les fils.',
    noSubscriptions: 'Vous n\'êtes abonné à aucun fil.',
    unknownUser: 'Utilisateur inconnu'
  },
  common: {
    save: 'Enregistrer',
    cancel: 'Annuler',
    delete: 'Supprimer',
    edit: 'Modifier',
    loading: 'Chargement...',
    error: 'Erreur',
    success: 'Succès',
    confirm: 'Confirmer',
    back: 'Retour',
    backHome: 'Retour à l\'accueil',
    search: 'Rechercher',
    noResults: 'Aucun résultat',
    seeAll: 'Voir tout',
    required: 'Obligatoire',
    optional: 'Optionnel',
    views: 'Vues',
    posted_by: 'Publié par',
    date_format: '{{date}} à {{time}}'
  },
  auth: {
    login: 'Connexion',
    signup: 'Inscription',
    logout: 'Déconnexion',
    email: 'Email',
    password: 'Mot de passe',
    username: 'Nom d\'utilisateur',
    forgotPassword: 'Mot de passe oublié ?',
    noAccount: 'Pas de compte ?',
    hasAccount: 'Vous avez déjà un compte ?',
    welcomeBack: 'Bienvenue sur VYBE',
    createAccount: 'Créez votre compte',
    invalidEmail: 'Email invalide',
    passwordTooShort: 'Mot de passe trop court',
    usernameTaken: 'Nom d\'utilisateur déjà pris',
    full_name: 'Nom complet',
    confirm_password: 'Confirmer le mot de passe',
    reset_password: 'Réinitialiser le mot de passe',
    login_success: 'Connexion réussie',
    signup_success: 'Inscription terminée',
    logout_success: 'Déconnecté',
    personalData: 'Données Personnelles',
    passwordStrength: {
      weak: 'Faible',
      medium: 'Moyenne',
      strong: 'Forte'
    },
    validation: {
      required: 'Champ obligatoire',
      email_invalid: 'Email invalide',
      password_short: 'Mot de passe trop court (min 8 caractères)',
      password_mismatch: 'Les mots de passe ne correspondent pas',
      password_complexity: 'Le mot de passe doit contenir une majuscule et un chiffre',
      username_min: 'Nom d\'utilisateur trop court (min 3 caractères)',
      username_max: 'Nom d\'utilisateur trop long (max 20 caractères)',
      username_pattern: 'Lettres, chiffres et underscores uniquement'
    }
  },
  accountSecurity: {
    subtitle: 'Gérez votre mot de passe et l\'accès au compte.',
    passwordMismatch: 'Les mots de passe ne correspondent pas',
    passwordLength: 'Le mot de passe doit contenir au moins 8 caractères',
    confirmPassword: 'Confirmer le mot de passe'
  },
  profileForm: {
    name: 'Prénom',
    surname: 'Nom',
    age: 'Âge',
    sex: 'Sexe',
    select: 'Sélectionner...',
    male: 'Homme',
    female: 'Femme',
    other: 'Autre',
    country: 'Pays',
    profession: 'Profession',
    bio: 'Bio',
    validation: {
      nameRequired: 'Prénom obligatoire',
      nameMin: 'Prénom trop court',
      lettersOnly: 'Lettres uniquement',
      surnameRequired: 'Nom obligatoire',
      surnameMin: 'Nom trop court',
      ageRequired: 'Âge obligatoire',
      ageMin: 'Vous devez avoir au moins 16 ans',
      ageMax: 'Âge invalide',
      sexRequired: 'Sexe obligatoire',
      countryRequired: 'Pays obligatoire',
      bioMax: 'Bio trop longue (max 160 caractères)'
    }
  },
  profile: {
    editProfile: 'Modifier le profil',
    followers: 'Abonnés',
    following: 'Abonnements',
    posts: 'Publications',
    bio: 'Bio',
    joinedDate: 'A rejoint le {{date}}',
    noPostsYet: 'Aucune publication pour le moment',
    followButton: 'Suivre',
    unfollowButton: 'Ne plus suivre',
    messageButton: 'Message',
    role: {
      m: 'Administrateur',
      f: 'Administratrice'
    },
    location: 'Localisation',
    website: 'Site web',
    joined: 'A rejoint',
    no_posts: 'Aucune publication',
    follow: 'Suivre',
    unfollow: 'Ne plus suivre',
    loadError: 'Erreur lors du chargement du profil',
    followed: 'Vous suivez maintenant {{username}}',
    unfollowed: 'Vous ne suivez plus {{username}}',
    notFound: 'Profil introuvable'
  },
  feed: {
    newPost: 'Nouveau Post',
    placeholder: 'À quoi pensez-vous ?',
    like: {
      one: '{{count}} j\'aime',
      other: '{{count}} j\'aime'
    },
    comment: {
      one: '{{count}} commentaire',
      other: '{{count}} commentaires'
    },
    share: 'Partager',
    repost: 'Republier',
    noPostsYet: 'Aucune publication dans votre fil',
    loadMore: 'Charger plus',
    type: {
      insight: 'Insight',
      poll: 'Sondage',
      link: 'Lien',
      thread: 'Fil'
    },
    actions: {
      like: 'J\'aime',
      unlike: 'Je n\'aime plus',
      comment: 'Commenter',
      share: 'Partager',
      save: 'Enregistrer',
      unsave: 'Retirer des enregistrements',
      report: 'Signaler',
      delete: 'Supprimer'
    },
    create: {
      title: 'Titre',
      content: 'Contenu',
      placeholder: 'Écrivez quelque chose...',
      submit: 'Publier',
      success: 'Post publié !',
      cancel: 'Annuler'
    }
  },
  explore: {
    title: 'Explorer',
    trending: 'Tendances',
    suggested: 'Suggéré pour vous',
    searchPlaceholder: 'Rechercher sur VYBE',
    topics: 'Sujets',
    people: 'Personnes',
    noResults: 'Aucun résultat trouvé',
    resultsFor: 'Résultats pour',
    noResultsDesc: 'Aucun résultat trouvé pour "{{query}}"',
    resetFilters: 'Réinitialiser les filtres',
    timeRange: {
      all: 'Tout le temps',
      month: 'Ce mois-ci',
      week: 'Cette semaine'
    },
    tabs: {
      similarPeople: 'Personnes similaires',
      discoverPeople: 'Découvrir des personnes'
    },
    addInterests: 'Ajoutez des intérêts pour trouver des personnes comme vous',
    editInterests: 'Modifier les intérêts'
  },
  notifications: {
    title: 'Notifications',
    markAllRead: 'Tout marquer comme lu',
    empty: 'Aucune notification',
    types: {
      like: 'a aimé votre publication',
      comment: 'a commenté votre publication',
      follow: 'a commencé à vous suivre',
      mention: 'vous a mentionné',
      repost: 'a republié votre publication'
    }
  },
  messages: {
    title: 'Messages',
    newMessage: 'Nouveau Message',
    searchConversations: 'Rechercher des conversations...',
    typeMessage: 'Écrivez un message...',
    send: 'Envoyer',
    empty: 'Aucun message',
    noConversationSelected: 'Sélectionnez une conversation',
    online: 'En ligne',
    offline: 'Hors ligne',
    lastSeen: 'Vu pour la dernière fois {{time}}',
    noConversationsFound: 'Aucune conversation trouvée',
    noRecentConversations: 'Aucune conversation récente'
  },
  privacy: {
    title: 'Confidentialité',
    subtitle: 'Gérer votre confidentialité',
    publicProfile: 'Profil Public',
    publicProfileDesc: 'Tout le monde peut voir vos publications et votre profil',
    showEmail: 'Afficher l\'email',
    showEmailDesc: 'Afficher votre adresse email sur le profil',
    allowMessages: 'Autoriser les messages',
    allowMessagesDesc: 'Tout le monde peut vous envoyer des messages directs',
    allowFollow: 'Autoriser le suivi',
    allowFollowDesc: 'Tout le monde peut vous suivre'
  },
  uiPreferences: {
    title: 'Préférences d\'interface',
    subtitle: 'Personnaliser l\'apparence de VYBE',
    appearance: 'Apparence',
    light: 'Clair',
    dark: 'Sombre',
    system: 'Système',
    hapticFeedback: 'Retour haptique',
    hapticDesc: 'Vibration au toucher',
    linkPreviews: 'Aperçus de liens',
    linkPreviewsDesc: 'Afficher les aperçus des liens dans les publications'
  },
  errors: {
    network: 'Erreur réseau',
    unauthorized: 'Non autorisé',
    forbidden: 'Accès refusé',
    notFound: 'Ressource non trouvée',
    serverError: 'Erreur serveur',
    timeout: 'Délai d\'attente dépassé',
    unknown: 'Erreur inconnue'
  },
  post: {
    create: {
      title: 'Titre',
      content: 'Contenu',
      placeholder: 'Écrivez quelque chose...',
      submit: 'Publier',
      success: 'Post publié !',
      cancel: 'Annuler'
    },
    type: {
      insight: 'Insight',
      poll: 'Sondage',
      link: 'Lien',
      thread: 'Fil'
    },
    actions: {
      like: 'J\'aime',
      unlike: 'Je n\'aime plus',
      comment: 'Commenter',
      share: 'Partager',
      save: 'Enregistrer',
      unsave: 'Retirer des enregistrements',
      report: 'Signaler',
      delete: 'Supprimer'
    }
  },
  nav: {
    home: 'Accueil',
    explore: 'Explorer',
    notifications: 'Notifications',
    messages: 'Messages',
    profile: 'Profil',
    settings: 'Paramètres',
    create_post: 'Nouveau Post',
    favorites: 'Favoris',
    topics: 'Sujets'
  }
};
