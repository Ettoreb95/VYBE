# Render env (VYBE) – pronto per copia/incolla

## vybe-backend

```env
NODE_ENV=production
MONGO_URI=REPLACE_ME
JWT_ACCESS_SECRET=KqYcLq7j2A9g9f1g9oZ9c8h5c4Vd0v1pQw2e3r4t5y6u7i8o
JWT_REFRESH_SECRET=R9n1u3p5a7s9d0f2g4h6j8k0l2z4x6c8v0b2n4m6q8w0e2r4
CORS_ORIGIN=https://vybe-frontend.onrender.com,http://localhost:5173
FRONTEND_URL=https://vybe-frontend.onrender.com
BACKEND_URL=https://vybe-backend.onrender.com
CONFIRMATION_BASE_URL=https://vybe-backend.onrender.com
CLOUDINARY_CLOUD_NAME=REPLACE_ME
CLOUDINARY_API_KEY=REPLACE_ME
CLOUDINARY_API_SECRET=REPLACE_ME
EMAIL_PROVIDER=smtp
BREVO_SMTP_HOST=smtp-relay.brevo.com
BREVO_SMTP_PORT=587
BREVO_SMTP_USER=apikey
BREVO_SMTP_KEY=REPLACE_ME
EMAIL_FROM=VYBE <noreply@tuodominio.com>
EMAIL_REPLY_TO=support@tuodominio.com
MASTER_ENCRYPTION_KEY=3nT7pQ2vX8kL5sR1mC9dH4bG6aJ0zY8uW2eF7tP9qN1xS4rD
LOG_IP_SALT=vybe-ip-salt-2026-REPLACE_ME
REDIS_DISABLED=true
```

## vybe-frontend

```env
VITE_API_URL=https://vybe-backend.onrender.com/api/v1
```
