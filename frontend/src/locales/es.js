export default {
  settings: {
    title: 'Configuración',
    loading: 'Cargando configuración...',
    loginRequired: 'Inicia sesión para cambiar la configuración',
    tabs: {
      profile: 'Perfil',
      privacy: 'Privacidad',
      notifications: 'Notificaciones',
      preferences: 'Preferencias',
      account: 'Cuenta',
      language: 'Idioma'
    }
  },
  language: {
    title: 'Idioma',
    subtitle: 'Elige el idioma de la interfaz',
    platformLabel: 'Idioma de la Plataforma',
    saved: 'Idioma guardado correctamente',
    saving: 'Guardando...',
    error: 'Error al guardar el idioma',
    options: {
      it: 'Italiano',
      en: 'English',
      es: 'Español',
      fr: 'Français'
    }
  },
  navbar: {
    home: 'Inicio',
    explore: 'Explorar',
    messages: 'Mensajes',
    notifications: 'Notificaciones',
    profile: 'Perfil',
    settings: 'Configuración',
    logout: 'Cerrar sesión',
    create_post: 'Nueva Publicación',
    favorites: 'Favoritos',
    topics: 'Temas'
  },
  feed: {
    relevant: 'Relevantes',
    friends: 'Amigos',
    newThread: 'Nuevo hilo',
    media: 'Multimedia',
    topic: 'Tema',
    resetFilters: 'Restablecer filtros',
    noFriendsContent: 'No se encontró contenido de amigos.',
    noRelevantContent: 'No se encontraron hilos relevantes.',
    seenAll: 'Has visto todo',
    createPost: 'Crear publicación',
    visibleInThreads: 'Visible en {{count}} hilos',
    publicGeneral: 'Público - General',
    titleFor: 'Título para',
    thinking: '¿Qué estás pensando, {{username}}?',
    createPoll: 'Crear encuesta',
    yourQuestion: 'Tu pregunta',
    option: 'Opción',
    addOption: 'Añadir opción',
    deadline: 'Fecha límite',
    answerType: 'Tipo de respuesta',
    pollTypes: {
      text: 'Texto',
      multiple: 'Opción múltiple',
      scale: 'Escala 1-5'
    },
    errors: {
      fileTooLarge: 'Archivo demasiado grande (máx 50MB)',
      unsupportedFormat: 'Formato no soportado'
    },
    pollQuestionError: 'Introduce una pregunta',
    pollOptionError: 'Las opciones no pueden estar vacías',
    pollDeadlineError: 'La fecha límite debe ser futura',
    createPostError: 'Error al crear la publicación',
    categories: {
      insight: 'Insight',
      integrazione: 'Integración',
      visione: 'Visión',
      domanda: 'Pregunta',
      fonte: 'Fuente',
      thread: 'Hilo'
    }
  },
  threadModal: {
    title: 'Seleccionar Hilo',
    errorLoading: 'No se pueden cargar los hilos.',
    noSubscriptions: 'No estás suscrito a ningún hilo.',
    unknownUser: 'Usuario desconocido'
  },
  common: {
    save: 'Guardar',
    cancel: 'Cancelar',
    delete: 'Eliminar',
    edit: 'Editar',
    loading: 'Cargando...',
    error: 'Error',
    success: 'Éxito',
    confirm: 'Confirmar',
    back: 'Atrás',
    backHome: 'Volver al Inicio',
    search: 'Buscar',
    noResults: 'Sin resultados',
    seeAll: 'Ver todo',
    required: 'Obligatorio',
    optional: 'Opcional',
    views: 'Vistas',
    posted_by: 'Publicado por',
    date_format: '{{date}} a las {{time}}'
  },
  auth: {
    login: 'Iniciar sesión',
    signup: 'Registrarse',
    logout: 'Cerrar sesión',
    email: 'Correo',
    password: 'Contraseña',
    username: 'Usuario',
    forgotPassword: '¿Olvidaste tu contraseña?',
    noAccount: '¿No tienes cuenta?',
    hasAccount: '¿Ya tienes cuenta?',
    welcomeBack: 'Bienvenido de nuevo a VYBE',
    createAccount: 'Crea tu cuenta',
    invalidEmail: 'Correo inválido',
    passwordTooShort: 'Contraseña muy corta',
    usernameTaken: 'Usuario en uso',
    full_name: 'Nombre Completo',
    confirm_password: 'Confirmar Contraseña',
    reset_password: 'Restablecer Contraseña',
    login_success: 'Inicio de sesión exitoso',
    signup_success: 'Registro completo',
    logout_success: 'Sesión cerrada',
    personalData: 'Datos Personales',
    passwordStrength: {
      weak: 'Débil',
      medium: 'Media',
      strong: 'Fuerte'
    },
    validation: {
      required: 'Campo obligatorio',
      email_invalid: 'Correo inválido',
      password_short: 'Contraseña muy corta (min 8 caracteres)',
      password_mismatch: 'Las contraseñas no coinciden',
      password_complexity: 'La contraseña debe contener una mayúscula y un número',
      username_min: 'Usuario muy corto (min 3 caracteres)',
      username_max: 'Usuario muy largo (max 20 caracteres)',
      username_pattern: 'Solo letras, números y guiones bajos'
    }
  },
  accountSecurity: {
    subtitle: 'Gestiona tu contraseña y acceso a la cuenta.',
    passwordMismatch: 'Las contraseñas no coinciden',
    passwordLength: 'La contraseña debe tener al menos 8 caracteres',
    confirmPassword: 'Confirmar Contraseña'
  },
  profileForm: {
    name: 'Nombre',
    surname: 'Apellido',
    age: 'Edad',
    sex: 'Sexo',
    select: 'Selecciona...',
    male: 'Hombre',
    female: 'Mujer',
    other: 'Otro',
    country: 'País',
    profession: 'Profesión',
    bio: 'Bio',
    validation: {
      nameRequired: 'Nombre obligatorio',
      nameMin: 'Nombre muy corto',
      lettersOnly: 'Solo letras',
      surnameRequired: 'Apellido obligatorio',
      surnameMin: 'Apellido muy corto',
      ageRequired: 'Edad obligatoria',
      ageMin: 'Debes tener al menos 16 años',
      ageMax: 'Edad no válida',
      sexRequired: 'Sexo obligatorio',
      countryRequired: 'País obligatorio',
      bioMax: 'Bio muy larga (max 160 caracteres)'
    }
  },
  profile: {
    editProfile: 'Editar Perfil',
    followers: 'Seguidores',
    following: 'Siguiendo',
    posts: 'Publicaciones',
    bio: 'Bio',
    joinedDate: 'Se unió el {{date}}',
    noPostsYet: 'Aún no hay publicaciones',
    followButton: 'Seguir',
    unfollowButton: 'Dejar de seguir',
    messageButton: 'Mensaje',
    role: {
      m: 'Administrador',
      f: 'Administradora'
    },
    location: 'Ubicación',
    website: 'Sitio web',
    joined: 'Se unió',
    no_posts: 'No hay publicaciones',
    follow: 'Seguir',
    unfollow: 'Dejar de seguir',
    loadError: 'Error al cargar el perfil',
    followed: 'Ahora sigues a {{username}}',
    unfollowed: 'Dejaste de seguir a {{username}}',
    notFound: 'Perfil no encontrado'
  },
  feed: {
    newPost: 'Nueva Publicación',
    placeholder: '¿Qué estás pensando?',
    like: {
      one: '{{count}} me gusta',
      other: '{{count}} me gusta'
    },
    comment: {
      one: '{{count}} comentario',
      other: '{{count}} comentarios'
    },
    share: 'Compartir',
    repost: 'Republicar',
    noPostsYet: 'No hay publicaciones en tu feed',
    loadMore: 'Cargar más',
    type: {
      insight: 'Insight',
      poll: 'Encuesta',
      link: 'Enlace',
      thread: 'Hilo'
    },
    actions: {
      like: 'Me gusta',
      unlike: 'Ya no me gusta',
      comment: 'Comentar',
      share: 'Compartir',
      save: 'Guardar',
      unsave: 'Quitar de guardados',
      report: 'Reportar',
      delete: 'Eliminar'
    },
    create: {
      title: 'Título',
      content: 'Contenido',
      placeholder: 'Escribe algo...',
      submit: 'Publicar',
      success: '¡Publicación realizada!',
      cancel: 'Cancelar'
    }
  },
  explore: {
    title: 'Explorar',
    trending: 'Tendencias',
    suggested: 'Sugerido para ti',
    searchPlaceholder: 'Buscar en VYBE',
    topics: 'Temas',
    people: 'Personas',
    noResults: 'No se encontraron resultados',
    resultsFor: 'Resultados para',
    noResultsDesc: 'No se encontraron resultados para "{{query}}"',
    resetFilters: 'Restablecer filtros',
    timeRange: {
      all: 'Siempre',
      month: 'Este mes',
      week: 'Esta semana'
    },
    tabs: {
      similarPeople: 'Personas similares',
      discoverPeople: 'Descubrir personas'
    },
    addInterests: 'Añade intereses para encontrar personas como tú',
    editInterests: 'Editar intereses'
  },
  notifications: {
    title: 'Notificaciones',
    markAllRead: 'Marcar todo como leído',
    empty: 'Sin notificaciones',
    types: {
      like: 'le gustó tu publicación',
      comment: 'comentó en tu publicación',
      follow: 'comenzó a seguirte',
      mention: 'te mencionó',
      repost: 'republicó tu publicación'
    }
  },
  messages: {
    title: 'Mensajes',
    newMessage: 'Nuevo Mensaje',
    searchConversations: 'Buscar conversaciones...',
    typeMessage: 'Escribe un mensaje...',
    send: 'Enviar',
    empty: 'Sin mensajes',
    noConversationSelected: 'Selecciona una conversación',
    online: 'En línea',
    offline: 'Desconectado',
    lastSeen: 'Visto por última vez {{time}}',
    noConversationsFound: 'No se encontraron conversaciones',
    noRecentConversations: 'No hay conversaciones recientes'
  },
  privacy: {
    title: 'Privacidad',
    subtitle: 'Gestiona tu privacidad',
    publicProfile: 'Perfil Público',
    publicProfileDesc: 'Cualquiera puede ver tus publicaciones y perfil',
    showEmail: 'Mostrar Correo',
    showEmailDesc: 'Mostrar tu correo en el perfil',
    allowMessages: 'Permitir Mensajes',
    allowMessagesDesc: 'Cualquiera puede enviarte mensajes directos',
    allowFollow: 'Permitir Seguir',
    allowFollowDesc: 'Cualquiera puede seguirte'
  },
  uiPreferences: {
    title: 'Preferencias de Interfaz',
    subtitle: 'Personaliza la apariencia de VYBE',
    appearance: 'Apariencia',
    light: 'Claro',
    dark: 'Oscuro',
    system: 'Sistema',
    hapticFeedback: 'Respuesta Háptica',
    hapticDesc: 'Vibración al tocar',
    linkPreviews: 'Vistas Previas de Enlaces',
    linkPreviewsDesc: 'Mostrar vistas previas de enlaces en publicaciones'
  },
  errors: {
    network: 'Error de red',
    unauthorized: 'No autorizado',
    forbidden: 'Acceso denegado',
    notFound: 'Recurso no encontrado',
    serverError: 'Error del servidor',
    timeout: 'Tiempo de espera agotado',
    unknown: 'Error desconocido'
  },
  post: {
    create: {
      title: 'Título',
      content: 'Contenido',
      placeholder: 'Escribe algo...',
      submit: 'Publicar',
      success: '¡Publicación realizada!',
      cancel: 'Cancelar'
    },
    type: {
      insight: 'Insight',
      poll: 'Encuesta',
      link: 'Enlace',
      thread: 'Hilo'
    },
    actions: {
      like: 'Me gusta',
      unlike: 'Ya no me gusta',
      comment: 'Comentar',
      share: 'Compartir',
      save: 'Guardar',
      unsave: 'Quitar de guardados',
      report: 'Reportar',
      delete: 'Eliminar'
    }
  },
  nav: {
    home: 'Inicio',
    explore: 'Explorar',
    notifications: 'Notificaciones',
    messages: 'Mensajes',
    profile: 'Perfil',
    settings: 'Configuración',
    create_post: 'Nueva Publicación',
    favorites: 'Favoritos',
    topics: 'Temas'
  }
};
