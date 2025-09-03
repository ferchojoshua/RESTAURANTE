# Guía de Despliegue - Backend RestroPro SaaS

## Configuración para Producción

### 1. Variables de Entorno

Copia el archivo `.env.example` a `.env` y configura las siguientes variables:

```bash
cp .env.example .env
```

### 2. Configuración de Base de Datos

```env
DATABASE_URL=mysql://usuario:password@host:puerto/nombre_bd
DATABASE_SSL=true
```

### 3. Configuración de Seguridad

```env
JWT_SECRET=tu_jwt_secret_muy_seguro_para_produccion_min_32_chars
ENCRYPTION_KEY=tu_clave_de_encriptacion_exactamente_32_chars
PASSWORD_SALT=12
```

### 4. Configuración del Frontend

```env
FRONTEND_DOMAIN=https://tu-dominio-frontend.com
FRONTEND_DOMAIN_COOKIE=tu-dominio-frontend.com
```

### 5. Configuración de Email (Opcional)

```env
SMTP_HOST=smtp.tu-proveedor.com
SMTP_PORT=587
SMTP_EMAIL=noreply@tu-dominio.com
SMTP_PASSWORD=tu_password_smtp
```

### 6. Configuración de Stripe (Opcional)

```env
STRIPE_SECRET=sk_live_tu_stripe_secret_key
STRIPE_WEBHOOK_SECRET=whsec_tu_webhook_secret
```

### 7. Configuración del Entorno

```env
NODE_ENV=production
PORT=3000
```

## Comandos de Despliegue

```bash
# Instalar dependencias
npm install --production

# Ejecutar en producción
npm start

# O con PM2 (recomendado)
pm2 start index.js --name "restropro-backend"
```

## Verificación

- ✅ Verificar que el puerto 3000 esté disponible
- ✅ Verificar conexión a la base de datos
- ✅ Verificar que el SSL esté configurado si es necesario
- ✅ Verificar que las variables de entorno estén cargadas correctamente
