# 🚀 DEPLOYMENT CHECKLIST - Nuevas Funcionalidades

## ❌ PROBLEMA ACTUAL
El servidor se está reiniciando constantemente porque faltan archivos en producción.

**Error:** `Script /srv/restropro/backend/restropro-saas-backend-1.8.0/index.js had too many unstable restarts (16)`

## 🔧 SOLUCIÓN INMEDIATA

### 1. **ESTABILIZAR SERVIDOR PRIMERO**
```bash
# En el servidor, reemplazar temporalmente app.js
cp /srv/restropro/backend/restropro-saas-backend-1.8.0/src/app.js /srv/restropro/backend/restropro-saas-backend-1.8.0/src/app_backup.js
# Subir app_temp.js como app.js temporalmente
pm2 restart restropro-api
```

### 2. **CONFIGURAR CORS**
```bash
# Agregar variable de entorno para CORS
export CORS_EXTRA_ORIGINS="https://restlimonysal.yeradsystems.com"
# O modificar FRONTEND_DOMAIN
export FRONTEND_DOMAIN="https://restlimonysal.yeradsystems.com"
```

## 📁 ARCHIVOS QUE FALTAN EN SERVIDOR

### **A. Scripts SQL (EJECUTAR PRIMERO)**
```bash
# Subir y ejecutar estos scripts en la base de datos:
```
1. `scripts_sql_cash_register.sql`
2. `scripts_sql_split_bill.sql` 
3. `scripts_sql_printer_routing.sql`

### **B. Backend - Servicios**
```bash
# Crear directorios si no existen y subir archivos:
/srv/restropro/backend/restropro-saas-backend-1.8.0/src/services/
```
- `cash_register.service.js`
- `split_bill.service.js`
- `printer_routing.service.js`

### **C. Backend - Controladores**
```bash
/srv/restropro/backend/restropro-saas-backend-1.8.0/src/controllers/
```
- `cash_register.controller.js`
- `split_bill.controller.js`
- `printer_routing.controller.js`

### **D. Backend - Rutas**
```bash
/srv/restropro/backend/restropro-saas-backend-1.8.0/src/routes/
```
- `cash_register.routes.js`
- `split_bill.routes.js`
- `printer_routing.routes.js`

### **E. Backend - Modificaciones**
```bash
# Archivos modificados que necesitan actualizarse:
```
- `src/app.js` (con las nuevas rutas)
- `src/controllers/pos.controller.js` (validación caja + print jobs)
- `src/services/pos.service.js` (cashSessionId)
- `src/controllers/orders.controller.js` (split bills)

### **F. Frontend - Nuevos Archivos**
```bash
/srv/restropro/frontend/src/
```
**Controladores:**
- `controllers/cash_register.controller.js`
- `controllers/split_bill.controller.js`
- `controllers/printer_routing.controller.js`

**Componentes:**
- `components/APIStatus.jsx`

**Vistas:**
- `views/CashRegisterPage.jsx`
- `views/SettingsViews/PrinterRoutingPage.jsx`

### **G. Frontend - Modificaciones**
```bash
# Archivos modificados:
```
- `src/App.jsx` (nuevas rutas)
- `src/components/Navbar.jsx` (link caja)
- `src/views/POSPage.jsx` (validación caja + ocupación mesas)
- `src/views/OrdersPage.jsx` (split bills)

## 🚀 PASOS DE DEPLOYMENT

### **PASO 1: Estabilizar (URGENTE)**
```bash
# Usar app_temp.js para que el servidor arranque
cp app_temp.js app.js
pm2 restart restropro-api
pm2 status
```

### **PASO 2: Configurar CORS**
```bash
export CORS_EXTRA_ORIGINS="https://restlimonysal.yeradsystems.com"
pm2 restart restropro-api
```

### **PASO 3: Subir archivos gradualmente**
1. Subir servicios y controladores
2. Ejecutar scripts SQL
3. Probar funcionalidad básica
4. Restaurar app.js completo
5. Subir frontend

### **PASO 4: Verificar**
```bash
curl https://apilimonysal.yeradsystems.com/
curl https://apilimonysal.yeradsystems.com/api/v1/dashboard
pm2 logs restropro-api --lines 20
```

## 📊 STATUS ACTUAL

- ❌ **Servidor:** Caído por archivos faltantes
- ❌ **CORS:** No configurado para frontend
- ✅ **Código:** Desarrollado y funcional localmente
- ❌ **SQL:** Scripts no ejecutados en producción
- ❌ **Frontend:** Archivos no subidos

## 🎯 PRIORIDAD

1. **URGENTE:** Estabilizar servidor con app_temp.js
2. **ALTO:** Configurar CORS
3. **MEDIO:** Subir archivos backend
4. **BAJO:** Subir archivos frontend
