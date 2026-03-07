export default {
  settings: {
    title: 'Settings',
    loading: 'Loading settings...',
    loginRequired: 'Login to change settings',
    tabs: {
      profile: 'Profile',
      privacy: 'Privacy',
      notifications: 'Notifications',
      preferences: 'Preferences',
      account: 'Account',
      language: 'Language'
    }
  },
  language: {
    title: 'Language',
    subtitle: 'Choose interface language',
    platformLabel: 'Platform Language',
    saved: 'Language saved successfully',
    saving: 'Saving...',
    error: 'Error saving language',
    options: {
      it: 'Italiano',
      en: 'English',
      es: 'Español',
      fr: 'Français'
    }
  },
  navbar: {
    home: 'Home',
    explore: 'Explore',
    messages: 'Messages',
    notifications: 'Notifications',
    profile: 'Profile',
    settings: 'Settings',
    logout: 'Logout',
    create_post: 'New Post',
    favorites: 'Favorites',
    topics: 'Topics'
  },
  feed: {
    relevant: 'Relevant',
    friends: 'Friends',
    newThread: 'New thread',
    media: 'Media',
    topic: 'Topic',
    resetFilters: 'Reset filters',
    noFriendsContent: 'No content from friends found.',
    noRelevantContent: 'No relevant threads found.',
    seenAll: 'You have seen it all',
    createPost: 'Create Post',
    visibleInThreads: 'Visible in {{count}} threads',
    publicGeneral: 'Public - General',
    titleFor: 'Title for',
    thinking: 'What\'s on your mind, {{username}}?',
    createPoll: 'Create Poll',
    yourQuestion: 'Your question',
    option: 'Option',
    addOption: 'Add option',
    deadline: 'Deadline',
    answerType: 'Answer type',
    pollTypes: {
      text: 'Text',
      multiple: 'Multiple Choice',
      scale: 'Scale 1-5'
    },
    errors: {
      fileTooLarge: 'File too large (max 50MB)',
      unsupportedFormat: 'Unsupported format'
    },
    pollQuestionError: 'Please enter a question',
    pollOptionError: 'Options cannot be empty',
    pollDeadlineError: 'Deadline must be in the future',
    createPostError: 'Error creating post',
    categories: {
      insight: 'Insight',
      integrazione: 'Integration',
      visione: 'Vision',
      domanda: 'Question',
      fonte: 'Source',
      thread: 'Thread'
    }
  },
  threadModal: {
    title: 'Select Thread',
    errorLoading: 'Unable to load threads.',
    noSubscriptions: 'You are not subscribed to any thread.',
    unknownUser: 'Unknown user'
  },
  common: {
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    loading: 'Loading...',
    error: 'Error',
    success: 'Success',
    confirm: 'Confirm',
    back: 'Back',
    backHome: 'Back to Home',
    search: 'Search',
    noResults: 'No results',
    seeAll: 'See all',
    required: 'Required',
    optional: 'Optional',
    views: 'Views',
    posted_by: 'Posted by',
    date_format: '{{date}} at {{time}}'
  },
  auth: {
    login: 'Login',
    signup: 'Sign up',
    logout: 'Logout',
    email: 'Email',
    password: 'Password',
    username: 'Username',
    forgotPassword: 'Forgot password?',
    noAccount: 'Don\'t have an account?',
    hasAccount: 'Already have an account?',
    welcomeBack: 'Welcome back to VYBE',
    createAccount: 'Create your account',
    invalidEmail: 'Invalid email',
    passwordTooShort: 'Password too short',
    usernameTaken: 'Username taken',
    full_name: 'Full Name',
    confirm_password: 'Confirm Password',
    reset_password: 'Reset Password',
    login_success: 'Login successful',
    signup_success: 'Registration complete',
    logout_success: 'Logged out',
    personalData: 'Personal Data',
    passwordStrength: {
      weak: 'Weak',
      medium: 'Medium',
      strong: 'Strong'
    },
    validation: {
      required: 'Required field',
      email_invalid: 'Invalid email',
      password_short: 'Password too short (min 8 chars)',
      password_mismatch: 'Passwords do not match',
      password_complexity: 'Password must contain an uppercase letter and a number',
      username_min: 'Username too short (min 3 chars)',
      username_max: 'Username too long (max 20 chars)',
      username_pattern: 'Letters, numbers and underscores only'
    }
  },
  accountSecurity: {
    subtitle: 'Manage your password and account access.',
    passwordMismatch: 'Passwords do not match',
    passwordLength: 'Password must be at least 8 characters',
    confirmPassword: 'Confirm Password',
    twoFactor: 'Two-Factor Authentication',
    twoFactorDesc: 'Protect your account with a second layer of security',
    twoFactorNote: 'Use an app like Google Authenticator or Aegis',
    comingSoon: null,
    twoFactorTitle: 'Two-Factor Authentication (2FA)',
    enable2FA: 'Enable 2FA',
    scanQR: 'Scan with Google Authenticator / Aegis / Raivo:',
    enterCode: 'Enter the 6-digit code:',
    '2faSuccess': '2FA enabled successfully!'
  },
  profileForm: {
    name: 'Name',
    surname: 'Surname',
    age: 'Age',
    sex: 'Sex',
    select: 'Select...',
    male: 'Male',
    female: 'Female',
    other: 'Other',
    country: 'Country',
    profession: 'Profession',
    bio: 'Bio',
    validation: {
      nameRequired: 'Name is required',
      nameMin: 'Name too short',
      lettersOnly: 'Letters only',
      surnameRequired: 'Surname is required',
      surnameMin: 'Surname too short',
      ageRequired: 'Age is required',
      ageMin: 'Must be at least 16 years old',
      ageMax: 'Invalid age',
      sexRequired: 'Sex is required',
      countryRequired: 'Country is required',
      bioMax: 'Bio too long (max 160 chars)'
    }
  },
  profile: {
    editProfile: 'Edit Profile',
    followers: 'Followers',
    following: 'Following',
    posts: 'Posts',
    bio: 'Bio',
    joinedDate: 'Joined {{date}}',
    noPostsYet: 'No posts yet',
    followButton: 'Follow',
    unfollowButton: 'Unfollow',
    messageButton: 'Message',
    role: {
      m: 'Admin',
      f: 'Admin'
    },
    location: 'Location',
    website: 'Website',
    joined: 'Joined',
    no_posts: 'No posts',
    follow: 'Follow',
    unfollow: 'Unfollow',
    loadError: 'Error loading profile',
    followed: 'You are now following {{username}}',
    unfollowed: 'You unfollowed {{username}}',
    notFound: 'Profile not found'
  },
  feed: {
    newPost: 'New Post',
    placeholder: 'What\'s on your mind?',
    like: {
      one: '{{count}} like',
      other: '{{count}} likes'
    },
    comment: {
      one: '{{count}} comment',
      other: '{{count}} comments'
    },
    share: 'Share',
    repost: 'Repost',
    noPostsYet: 'No posts in your feed',
    loadMore: 'Load more',
    type: {
      insight: 'Insight',
      poll: 'Poll',
      link: 'Link',
      thread: 'Thread'
    },
    actions: {
      like: 'Like',
      unlike: 'Unlike',
      comment: 'Comment',
      share: 'Share',
      save: 'Save',
      unsave: 'Unsave',
      report: 'Report',
      delete: 'Delete'
    },
    create: {
      title: 'Title',
      content: 'Content',
      placeholder: 'Write something...',
      submit: 'Post',
      success: 'Post published!',
      cancel: 'Cancel'
    }
  },
  explore: {
    title: 'Explore',
    trending: 'Trending',
    suggested: 'Suggested for you',
    searchPlaceholder: 'Search VYBE',
    topics: 'Topics',
    people: 'People',
    noResults: 'No results found',
    resultsFor: 'Results for',
    noResultsDesc: 'No results found for "{{query}}"',
    resetFilters: 'Reset filters',
    timeRange: {
      all: 'All time',
      month: 'This month',
      week: 'This week'
    },
    tabs: {
      similarPeople: 'Similar People',
      discoverPeople: 'Discover People'
    },
    addInterests: 'Add interests to find people like you',
    editInterests: 'Edit Interests'
  },
  notifications: {
    title: 'Notifications',
    markAllRead: 'Mark all as read',
    empty: 'No notifications',
    types: {
      like: 'liked your post',
      comment: 'commented on your post',
      follow: 'started following you',
      mention: 'mentioned you',
      repost: 'reposted your post'
    }
  },
  messages: {
    title: 'Messages',
    newMessage: 'New Message',
    searchConversations: 'Search conversations...',
    typeMessage: 'Type a message...',
    send: 'Send',
    empty: 'No messages',
    noConversationSelected: 'Select a conversation',
    online: 'Online',
    offline: 'Offline',
    lastSeen: 'Last seen {{time}}',
    noConversationsFound: 'No conversations found',
    noRecentConversations: 'No recent conversations'
  },
  privacy: {
    title: 'Privacy',
    subtitle: 'Manage your privacy',
    publicProfile: 'Public Profile',
    publicProfileDesc: 'Anyone can see your posts and profile',
    showEmail: 'Show Email',
    showEmailDesc: 'Show your email address on profile',
    allowMessages: 'Allow Messages',
    allowMessagesDesc: 'Anyone can send you direct messages',
    allowFollow: 'Allow Follow',
    allowFollowDesc: 'Anyone can follow you'
  },
  uiPreferences: {
    title: 'Interface Preferences',
    subtitle: 'Customize VYBE appearance',
    appearance: 'Appearance',
    light: 'Light',
    dark: 'Dark',
    system: 'System',
    hapticFeedback: 'Haptic Feedback',
    hapticDesc: 'Vibration on touch',
    linkPreviews: 'Link Previews',
    linkPreviewsDesc: 'Show previews for links in posts'
  },
  errors: {
    network: 'Network error',
    unauthorized: 'Unauthorized',
    forbidden: 'Access denied',
    notFound: 'Resource not found',
    serverError: 'Server error',
    timeout: 'Request timeout',
    unknown: 'Unknown error'
  },
  post: {
    create: {
      title: 'Title',
      content: 'Content',
      placeholder: 'Write something...',
      submit: 'Post',
      success: 'Post published!',
      cancel: 'Cancel'
    },
    type: {
      insight: 'Insight',
      poll: 'Poll',
      link: 'Link',
      thread: 'Thread'
    },
    actions: {
      like: 'Like',
      unlike: 'Unlike',
      comment: 'Comment',
      share: 'Share',
      save: 'Save',
      unsave: 'Unsave',
      report: 'Report',
      delete: 'Delete'
    }
  },
  nav: {
    home: 'Home',
    explore: 'Explore',
    notifications: 'Notifications',
    messages: 'Messages',
    profile: 'Profile',
    settings: 'Settings',
    create_post: 'New Post',
    favorites: 'Favorites',
    topics: 'Topics'
  }
};
