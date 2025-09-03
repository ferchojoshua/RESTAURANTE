# 🖨️ AGENTE DE IMPRESIÓN LOCAL

## 📋 **¿Qué es esto?**

Este agente resuelve el problema de impresión desde dispositivos móviles:

- **Backend**: Está en VPS (sin impresoras)
- **Impresoras**: Están en tu PC local
- **Órdenes móviles**: No pueden imprimir directamente

El agente **conecta** tu PC local con el backend para imprimir automáticamente.

## 🚀 **Instalación y Configuración**

### 1. **No Necesitas Configurar Nada**

El agente te pedirá las credenciales cuando lo ejecutes por primera vez:

- ✅ **Usuario**: Tu email de administrador (ej: `admin@local.test`)
- ✅ **Contraseña**: Tu contraseña actual del sistema
- ✅ **Opcional**: Puedes guardar las credenciales para no ingresarlas cada vez

### 2. **Instalar Dependencias** (si es necesario)

```bash
npm install node-fetch
```

### 3. **Ejecutar el Agente**

**Opción A: Archivo .bat (Recomendado)**
```
Doble clic en: start_print_agent.bat
```

**Opción B: Línea de comandos**
```bash
node print_agent.js
```

## 🔧 **Cómo Funciona**

### **Flujo Completo:**

1. **Mesero** envía orden desde celular → **Backend** (VPS)
2. **Backend** crea trabajos de impresión → Base de datos
3. **Agente Local** (tu PC) consulta cada 5 segundos → Backend
4. **Agente** descarga trabajos pendientes → Imprime localmente
5. **Agente** marca trabajos como completados → Backend

### **Configuración Automática:**

- ✅ **Detecta** automáticamente tus impresoras instaladas
- ✅ **Respeta** las configuraciones que hiciste en el panel
- ✅ **Imprime** en la impresora correcta según la estación
- ✅ **Maneja errores** y reintenta automáticamente

## 📊 **Panel de Control**

El agente muestra información en tiempo real:

```
[2025-01-09T10:30:15.123Z] [INFO] 🚀 Iniciando Agente de Impresión Local...
[2025-01-09T10:30:15.234Z] [INFO] ✅ Autenticación exitosa
[2025-01-09T10:30:15.345Z] [INFO] 🔍 Detectando impresoras disponibles...
[2025-01-09T10:30:15.456Z] [INFO] 📋 2 impresoras detectadas:
[2025-01-09T10:30:15.567Z] [INFO]    1. POS-90 (usb) - Disponible
[2025-01-09T10:30:15.678Z] [INFO]    2. EPSON L3250 Series (local) - Disponible
[2025-01-09T10:30:15.789Z] [INFO] ✅ Agente iniciado. Esperando trabajos de impresión...

[2025-01-09T10:35:20.123Z] [INFO] 📋 1 trabajos de impresión pendientes
[2025-01-09T10:35:20.234Z] [INFO] 🖨️ Procesando trabajo 45 para estación "Cocina Principal"
[2025-01-09T10:35:20.345Z] [INFO] 🖨️ Imprimiendo en "POS-90"...
[2025-01-09T10:35:22.456Z] [INFO] ✅ Trabajo 45 impreso exitosamente
[2025-01-09T10:35:22.567Z] [INFO] ✅ Procesados 1/1 trabajos de impresión
```

## ⚠️ **Importante**

### **Requisitos:**
- ✅ PC debe estar **encendida** y **conectada a internet**
- ✅ Impresoras deben estar **instaladas** y **funcionando**
- ✅ Usuario debe tener **permisos** para imprimir

### **Seguridad:**
- 🔐 **Credenciales** se guardan localmente
- 🔐 **Token** se renueva automáticamente
- 🔐 **Comunicación** encriptada (HTTPS)

### **Mantenimiento:**
- 📝 **Logs** se guardan en `print_agent.log`
- 🔄 **Reinicio automático** en caso de errores
- ⏹️ **Ctrl+C** para detener el agente

## 🆘 **Solución de Problemas**

### **Error: "No se pudo autenticar"**
```
❌ Verificar USERNAME y PASSWORD en print_agent.js
❌ Verificar que el usuario existe en el sistema
❌ Verificar conexión a internet
```

### **Error: "Impresora no encontrada"**
```
❌ Verificar que la impresora está instalada en Windows
❌ Verificar que el nombre coincide con el configurado
❌ Reiniciar el agente para redetectar impresoras
```

### **Error: "Error de conexión"**
```
❌ Verificar conexión a internet
❌ Verificar que el backend está funcionando
❌ Verificar firewall/antivirus
```

## 🎯 **Resultado Final**

Una vez configurado:

1. **Administrador** (tú) → Configuras impresoras desde PC → Se guardan
2. **Meseros** → Envían órdenes desde celular → Se procesan
3. **Agente** → Imprime automáticamente → En impresoras configuradas
4. **Clientes** → Reciben tickets → Sin intervención manual

**¡El sistema funciona 100% automático!** 🚀
