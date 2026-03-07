/**
 * Schema di riferimento per la validazione dei file di traduzione.
 * Definisce la struttura attesa per tutti i file di lingua.
 * I valori sono stringhe vuote o indicatori di tipo.
 */
export const localeSchema = {
  settings: {
    title: '',
    loading: '',
    loginRequired: '',
    tabs: {
      profile: '',
      privacy: '',
      notifications: '',
      preferences: '',
      account: '',
      language: ''
    }
  },
  language: {
    title: '',
    subtitle: '',
    platformLabel: '',
    saved: '',
    saving: '',
    error: '',
    options: {
      it: '',
      en: '',
      es: '',
      fr: ''
    }
  },
  navbar: {
    home: '',
    explore: '',
    messages: '',
    notifications: '',
    profile: '',
    settings: '',
    logout: '',
    create_post: '',
    favorites: '',
    topics: ''
  },
  common: {
    save: '',
    cancel: '',
    delete: '',
    edit: '',
    loading: '',
    error: '',
    success: '',
    confirm: '',
    back: '',
    backHome: '',
    search: '',
    noResults: '',
    seeAll: '',
    required: '',
    optional: '',
    views: '',
    posted_by: '',
    date_format: ''
  },
  auth: {
    login: '',
    signup: '',
    logout: '',
    email: '',
    password: '',
    username: '',
    forgotPassword: '',
    noAccount: '',
    hasAccount: '',
    welcomeBack: '',
    createAccount: '',
    invalidEmail: '',
    passwordTooShort: '',
    usernameTaken: '',
    full_name: '',
    confirm_password: '',
    reset_password: '',
    login_success: '',
    signup_success: '',
    logout_success: '',
    personalData: '',
    passwordStrength: {
      weak: '',
      medium: '',
      strong: ''
    },
    validation: {
      required: '',
      email_invalid: '',
      password_short: '',
      password_mismatch: '',
      username_min: '',
      username_max: '',
      username_pattern: '',
      password_complexity: ''
    }
  },
  accountSecurity: {
    subtitle: '',
    passwordMismatch: '',
    passwordLength: '',
    confirmPassword: ''
  },
  profileForm: {
    name: '',
    surname: '',
    age: '',
    sex: '',
    select: '',
    male: '',
    female: '',
    other: '',
    country: '',
    profession: '',
    bio: '',
    validation: {
      nameRequired: '',
      nameMin: '',
      lettersOnly: '',
      surnameRequired: '',
      surnameMin: '',
      ageRequired: '',
      ageMin: '',
      ageMax: '',
      sexRequired: '',
      countryRequired: '',
      bioMax: ''
    }
  },
  profile: {
    editProfile: '',
    followers: '',
    following: '',
    posts: '',
    bio: '',
    joinedDate: '',
    noPostsYet: '',
    followButton: '',
    unfollowButton: '',
    messageButton: '',
    role: {
      m: '',
      f: ''
    },
    location: '',
    website: '',
    joined: '',
    no_posts: '',
    follow: '',
    unfollow: '',
    loadError: '',
    followed: '',
    unfollowed: '',
    notFound: ''
  },
  feed: {
    newPost: '',
    placeholder: '',
    like: {
      one: '',
      other: ''
    },
    comment: {
      one: '',
      other: ''
    },
    share: '',
    repost: '',
    noPostsYet: '',
    loadMore: '',
    type: {
      insight: '',
      poll: '',
      link: '',
      thread: ''
    },
    actions: {
      like: '',
      unlike: '',
      comment: '',
      share: '',
      save: '',
      unsave: '',
      report: '',
      delete: ''
    },
    create: {
      title: '',
      content: '',
      placeholder: '',
      submit: '',
      success: '',
      cancel: ''
    }
  },
  explore: {
    title: '',
    trending: '',
    suggested: '',
    searchPlaceholder: '',
    topics: '',
    people: '',
    noResults: '',
    resultsFor: '',
    noResultsDesc: '',
    resetFilters: '',
    timeRange: {
      all: '',
      month: '',
      week: ''
    },
    tabs: {
      similarPeople: '',
      discoverPeople: ''
    },
    addInterests: '',
    editInterests: ''
  },
  notifications: {
    title: '',
    markAllRead: '',
    empty: '',
    types: {
      like: '',
      comment: '',
      follow: '',
      mention: '',
      repost: ''
    }
  },
  messages: {
    title: '',
    newMessage: '',
    searchConversations: '',
    typeMessage: '',
    send: '',
    empty: '',
    noConversationSelected: '',
    online: '',
    offline: '',
    lastSeen: '',
    noConversationsFound: '',
    noRecentConversations: ''
  },
  privacy: {
    title: '',
    subtitle: '',
    publicProfile: '',
    publicProfileDesc: '',
    showEmail: '',
    showEmailDesc: '',
    allowMessages: '',
    allowMessagesDesc: '',
    allowFollow: '',
    allowFollowDesc: ''
  },
  uiPreferences: {
    title: '',
    subtitle: '',
    appearance: '',
    light: '',
    dark: '',
    system: '',
    hapticFeedback: '',
    hapticDesc: '',
    linkPreviews: '',
    linkPreviewsDesc: ''
  },
  errors: {
    network: '',
    unauthorized: '',
    forbidden: '',
    notFound: '',
    serverError: '',
    timeout: '',
    unknown: ''
  },
  post: {
    create: {
      title: '',
      content: '',
      placeholder: '',
      submit: '',
      success: '',
      cancel: ''
    },
    type: {
      insight: '',
      poll: '',
      link: '',
      thread: ''
    },
    actions: {
      like: '',
      unlike: '',
      comment: '',
      share: '',
      save: '',
      unsave: '',
      report: '',
      delete: ''
    }
  },
  nav: {
    home: '',
    explore: '',
    notifications: '',
    messages: '',
    profile: '',
    settings: '',
    create_post: '',
    favorites: '',
    topics: ''
  }
};
