# Guía Paso a Paso: Subir Configuración de Nginx al VPS

## 📋 Problema Resuelto
Esta guía soluciona el error CORS:
```
Access to XMLHttpRequest has been blocked by CORS policy: The 'Access-Control-Allow-Origin' header contains multiple values 'https://restlimonysal.yeradsystems.com, https://restlimonysal.yeradsystems.com', but only one is allowed.
```

## 🚀 Pasos para Subir la Configuración

### Paso 1: Preparar el Archivo de Configuración Local

1. **Crear el archivo de configuración correcto:**
```bash
# En tu máquina local, crear el archivo nginx_fixed.conf
cat > nginx_fixed.conf << 'EOF'
server {
    listen 80;
    server_name apilimonysal.yeradsystems.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl;
    server_name apilimonysal.yeradsystems.com;

    ssl_certificate /etc/letsencrypt/live/apilimonysal.yeradsystems.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/apilimonysal.yeradsystems.com/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    client_max_body_size 50M;

    location /health {
        return 200 "OK";
        add_header Content-Type text/plain;
    }

    location / {
        proxy_pass http://127.0.0.1:3002;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /socket.io/ {
        proxy_pass http://127.0.0.1:3002;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # CORS headers - UNA SOLA CONFIGURACIÓN
        add_header Access-Control-Allow-Origin "https://restlimonysal.yeradsystems.com" always;
        add_header Access-Control-Allow-Methods "GET, POST, PUT, DELETE, OPTIONS" always;
        add_header Access-Control-Allow-Headers "DNT,User-Agent,X-Requested-With,If-Modified-Since,Cache-Control,Content-Type,Range,Authorization,x-agent-token" always;
        add_header Access-Control-Allow-Credentials "true" always;
        add_header Access-Control-Max-Age "86400" always;
    }
}
EOF
```

### Paso 2: Hacer Respaldo de la Configuración Actual

2. **Conectarse al VPS y hacer backup:**
```bash
ssh root@apilimonysal.yeradsystems.com

# Crear respaldo de la configuración actual
cp /etc/nginx/sites-available/apilimonysal.yeradsystems.com.conf /etc/nginx/sites-available/apilimonysal.yeradsystems.com.conf.backup.$(date +%Y%m%d_%H%M%S)

# Verificar que el backup se creó
ls -la /etc/nginx/sites-available/apilimonysal.yeradsystems.com.conf.backup.*
```

### Paso 3: Subir el Archivo al VPS

**Opción A: Usando SCP (Recomendado)**
```bash
# Desde tu máquina local
scp nginx_fixed.conf root@apilimonysal.yeradsystems.com:/tmp/

# Conectarse al VPS y mover el archivo
ssh root@apilimonysal.yeradsystems.com
cp /tmp/nginx_fixed.conf /etc/nginx/sites-available/apilimonysal.yeradsystems.com.conf
```

**Opción B: Usando nano/vim en el VPS**
```bash
ssh root@apilimonysal.yeradsystems.com
nano /etc/nginx/sites-available/apilimonysal.yeradsystems.com.conf

# Borrar todo el contenido y pegar la configuración nueva
# Ctrl+X, Y, Enter para guardar
```

**Opción C: Usando cat (Método directo)**
```bash
ssh root@apilimonysal.yeradsystems.com

cat > /etc/nginx/sites-available/apilimonysal.yeradsystems.com.conf << 'ENDFILE'
server {
    listen 80;
    server_name apilimonysal.yeradsystems.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl;
    server_name apilimonysal.yeradsystems.com;

    ssl_certificate /etc/letsencrypt/live/apilimonysal.yeradsystems.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/apilimonysal.yeradsystems.com/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    client_max_body_size 50M;

    location /health {
        return 200 "OK";
        add_header Content-Type text/plain;
    }

    location / {
        proxy_pass http://127.0.0.1:3002;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /socket.io/ {
        proxy_pass http://127.0.0.1:3002;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        add_header Access-Control-Allow-Origin "https://restlimonysal.yeradsystems.com" always;
        add_header Access-Control-Allow-Methods "GET, POST, PUT, DELETE, OPTIONS" always;
        add_header Access-Control-Allow-Headers "DNT,User-Agent,X-Requested-With,If-Modified-Since,Cache-Control,Content-Type,Range,Authorization,x-agent-token" always;
        add_header Access-Control-Allow-Credentials "true" always;
        add_header Access-Control-Max-Age "86400" always;
    }
}
ENDFILE
```

### Paso 4: Verificar la Configuración

4. **Probar la sintaxis de Nginx:**
```bash
# Verificar que la configuración es válida
nginx -t

# Deberías ver:
# nginx: the configuration file /etc/nginx/nginx.conf syntax is ok
# nginx: configuration file /etc/nginx/nginx.conf test is successful
```

5. **Si hay errores, verificar el archivo:**
```bash
# Ver el contenido del archivo
cat /etc/nginx/sites-available/apilimonysal.yeradsystems.com.conf

# Verificar que no hay caracteres extraños
wc -l /etc/nginx/sites-available/apilimonysal.yeradsystems.com.conf
```

### Paso 5: Aplicar los Cambios

6. **Recargar Nginx:**
```bash
# Si la prueba fue exitosa, recargar nginx
systemctl reload nginx

# Verificar el estado
systemctl status nginx
```

7. **Verificar que el servicio está funcionando:**
```bash
# Verificar que nginx está corriendo
ps aux | grep nginx

# Verificar que está escuchando en los puertos correctos
netstat -tlnp | grep :443
netstat -tlnp | grep :80
```

### Paso 6: Probar la Configuración

8. **Probar desde el navegador:**
   - Ir a `https://restlimonysal.yeradsystems.com`
   - Abrir DevTools → Network
   - Verificar que no hay errores CORS
   - Verificar que las peticiones a `/api/v1/pos/init` funcionan

9. **Probar con curl:**
```bash
# Probar el endpoint que estaba fallando
curl -H "Origin: https://restlimonysal.yeradsystems.com" \
     -H "Access-Control-Request-Method: GET" \
     -H "Access-Control-Request-Headers: authorization" \
     -X OPTIONS \
     https://apilimonysal.yeradsystems.com/api/v1/pos/init

# Verificar que devuelve los headers CORS correctos
```

## 🔧 Comandos de Troubleshooting

### Si algo sale mal:

**Restaurar backup:**
```bash
# Listar backups disponibles
ls -la /etc/nginx/sites-available/apilimonysal.yeradsystems.com.conf.backup.*

# Restaurar el backup más reciente
cp /etc/nginx/sites-available/apilimonysal.yeradsystems.com.conf.backup.YYYYMMDD_HHMMSS /etc/nginx/sites-available/apilimonysal.yeradsystems.com.conf

# Probar y recargar
nginx -t && systemctl reload nginx
```

**Ver logs de error:**
```bash
# Ver logs de nginx
tail -f /var/log/nginx/error.log

# Ver logs del sistema
journalctl -u nginx -f
```

**Verificar configuración actual:**
```bash
# Ver configuración activa
nginx -T | grep -A 20 -B 5 "Access-Control-Allow-Origin"
```

## ✅ Verificación Final

Después de aplicar los cambios, deberías ver:

1. **En DevTools → Network:**
   - Headers de respuesta con un solo `Access-Control-Allow-Origin`
   - Sin errores CORS en la consola
   - Peticiones exitosas a `/api/v1/pos/init`

2. **En los logs de Nginx:**
   - Sin errores relacionados con CORS
   - Peticiones procesadas correctamente

## 🎯 Puntos Clave

- ✅ **Una sola configuración CORS** por location
- ✅ **Backup antes de cambios** para poder revertir
- ✅ **Probar configuración** antes de aplicar
- ✅ **Verificar funcionamiento** después de aplicar
- ✅ **Headers específicos** para Socket.IO en `/socket.io/`

---

**¡La configuración está lista para resolver el problema CORS! 🚀**