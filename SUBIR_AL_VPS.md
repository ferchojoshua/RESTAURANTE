# 🚀 ARCHIVOS PARA SUBIR AL VPS - SOLUCIÓN 502 ERROR

## 📁 **ARCHIVOS CRÍTICOS QUE DEBES SUBIR:**

### 1. **SERVICIO PRINCIPAL** (CRÍTICO - SIN ESTE EL SISTEMA NO FUNCIONA)
```
📂 /srv/restropro/backend/restropro-saas-backend-1.8.0/src/services/
└── printer_routing.service.js
```
**Fuente local:** `backend/restropro-saas-backend-1.8.0/src/services/printer_routing.service.js`

### 2. **RUTAS SIMPLIFICADAS** (CRÍTICO)
```
📂 /srv/restropro/backend/restropro-saas-backend-1.8.0/src/routes/
└── printer_routing.routes.js
```
**Fuente local:** `backend/restropro-saas-backend-1.8.0/src/routes/printer_routing.routes.js`

### 3. **APP PRINCIPAL** (CAMBIAR DE app_temp.js A app.js)
```
📂 /srv/restropro/backend/restropro-saas-backend-1.8.0/src/
└── app.js
```
**Fuente local:** `backend/restropro-saas-backend-1.8.0/src/app.js`

---

## 🔧 **PASOS PARA SOLUCIONAR:**

### **PASO 1: Subir archivos via FTP/SFTP**
1. Conecta a tu VPS
2. Navega a `/srv/restropro/backend/restropro-saas-backend-1.8.0/src/`
3. Sube los 3 archivos mencionados arriba

### **PASO 2: Verificar que app.js se está usando (no app_temp.js)**
En el VPS, verifica que `index.js` esté importando `./src/app` (no `./src/app_temp`)

### **PASO 3: Reiniciar el backend**
```bash
# Conecta via SSH al VPS
ssh tu-usuario@apilimonysal.yeradsystems.com

# Reinicia PM2
pm2 restart restropro-api
# O si es diferente el nombre:
pm2 restart all

# Verifica el estado
pm2 status
pm2 logs restropro-api
```

---

## 🚨 **SI SIGUE FALLANDO:**

### **Opción A: Usar versión temporal estable**
Si el problema persiste, puedes temporalmente:

1. En el VPS, edita `app_temp.js`
2. Descomenta estas líneas:
```javascript
const printerRoutingRoutes = require("./routes/printer_routing.routes");
app.use("/api/v1/printer-routing", printerRoutingRoutes);
```

### **Opción B: Verificar logs de error**
```bash
# Ver logs detallados
pm2 logs restropro-api --lines 50

# Ver si hay errores de módulos faltantes
pm2 logs restropro-api | grep "Cannot find module"
```

---

## ✅ **VERIFICACIÓN FINAL:**

Una vez subidos los archivos y reiniciado:

1. **Prueba la API directamente:**
   ```
   https://apilimonysal.yeradsystems.com/
   ```
   Debería responder: `⚡️`

2. **Prueba Socket.IO:**
   ```
   https://apilimonysal.yeradsystems.com/socket.io/
   ```
   No debería dar 502

3. **Prueba autenticación:**
   ```
   POST https://apilimonysal.yeradsystems.com/api/v1/auth/signin
   ```
   No debería dar CORS error

---

## 📞 **CONTACTO DE EMERGENCIA:**

Si sigues teniendo problemas:
1. Comparte los logs de PM2: `pm2 logs restropro-api`
2. Verifica qué archivo está usando: `cat /srv/restropro/backend/restropro-saas-backend-1.8.0/index.js`
3. Confirma que los archivos se subieron: `ls -la /srv/restropro/backend/restropro-saas-backend-1.8.0/src/services/printer*`
