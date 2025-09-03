# Guía de Despliegue - Frontend RestroPro SaaS

## Configuración para Producción

### 1. Variables de Entorno

Copia el archivo `.env.production` y configura las URLs de tu servidor:

```bash
cp .env.production .env.production.local
```

### 2. Configuración de URLs

```env
VITE_BACKEND=https://api.tu-dominio.com
VITE_BACKEND_SOCKET_IO=https://api.tu-dominio.com
VITE_BACKEND_IMAGES_BASE_URL=https://api.tu-dominio.com
VITE_FRONTEND_DOMAIN=https://app.tu-dominio.com
```

### 3. Configuración de Stripe (Opcional)

```env
VITE_STRIPE_PRODUCT_SUBSCRIPTION_KEY=price_live_tu_product_key
```

## Build para Producción

```bash
# Instalar dependencias
npm install

# Build para producción
npm run build

# Preview del build (opcional)
npm run preview
```

## Despliegue

### Opción 1: Servidor Web Estático (Recomendado)

```bash
# Los archivos están en la carpeta dist/
# Sube el contenido de dist/ a tu servidor web
```

### Opción 2: Servidor Node.js

```bash
# Usar serve para servir archivos estáticos
npm install -g serve
serve -s dist -l 5173
```

### Opción 3: Docker

```dockerfile
FROM nginx:alpine
COPY dist/ /usr/share/nginx/html/
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

## Configuración del Servidor Web

### Nginx

```nginx
server {
    listen 80;
    server_name tu-dominio.com;
    
    location / {
        root /path/to/dist;
        try_files $uri $uri/ /index.html;
    }
    
    # Configuración para archivos estáticos
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### Apache

```apache
<VirtualHost *:80>
    ServerName tu-dominio.com
    DocumentRoot /path/to/dist
    
    <Directory /path/to/dist>
        Options -Indexes
        AllowOverride All
        Require all granted
        
        # Rewrite para SPA
        RewriteEngine On
        RewriteBase /
        RewriteRule ^index\.html$ - [L]
        RewriteCond %{REQUEST_FILENAME} !-f
        RewriteCond %{REQUEST_FILENAME} !-d
        RewriteRule . /index.html [L]
    </Directory>
</VirtualHost>
```

## Verificación

- ✅ Verificar que todas las URLs del backend estén configuradas correctamente
- ✅ Verificar que el build se complete sin errores
- ✅ Verificar que la aplicación se conecte al backend en producción
- ✅ Verificar que las rutas SPA funcionen correctamente
- ✅ Verificar que los archivos estáticos se sirvan con cache headers
