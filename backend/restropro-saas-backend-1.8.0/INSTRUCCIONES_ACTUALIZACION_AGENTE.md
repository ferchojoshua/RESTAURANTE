# Instrucciones para Actualizar el Agente de Impresión

## Problema Resuelto

Se ha corregido un error en el agente de impresión que impedía la conexión correcta con el servidor. El problema era que el agente no podía obtener el `tenant_id` correctamente, lo que causaba errores 500 (Internal Server Error) al intentar obtener trabajos de impresión.

## Cambios Realizados

1. **Middleware de autenticación del agente**: Se ha modificado para asignar correctamente el `tenant_id`.
2. **Controlador de impresión**: Se ha mejorado para manejar correctamente los casos donde el `tenant_id` no está disponible.
3. **Agente de impresión**: Se ha actualizado para usar la URL correcta del backend.

## Instrucciones para Actualizar

### Opción 1: Actualizar Automáticamente (Recomendado)

1. Descargue los archivos actualizados del repositorio.
2. Ejecute el script `subir_cambios_produccion.bat` (Windows) o `subir_cambios_produccion.sh` (Linux).
3. El script reiniciará automáticamente el servidor backend en el VPS usando PM2.
4. Reinicie el agente de impresión en cada computadora cliente donde esté instalado:
   - En Windows: Cierre y vuelva a abrir el programa `print_agent_simple.js`
   - En Linux: Ejecute `systemctl restart print-agent` o reinicie el servicio correspondiente

### Opción 2: Actualizar mediante FTP

1. Conéctese al servidor VPS mediante su cliente FTP preferido:
   - **Servidor**: apilimonysal.yeradsystems.com
   - **Usuario**: su_usuario_ftp
   - **Contraseña**: su_contraseña_ftp
   - **Puerto**: 21 (o el puerto configurado para FTP)

2. Navegue al directorio del backend: `/srv/restropro/backend/restropro-saas-backend-1.8.0/`

3. Suba los siguientes archivos a sus respectivas ubicaciones:
   - `src/middlewares/auth.middleware.js` → `/srv/restropro/backend/restropro-saas-backend-1.8.0/src/middlewares/`
   - `src/controllers/printer_routing.controller.js` → `/srv/restropro/backend/restropro-saas-backend-1.8.0/src/controllers/`
   - `AgentImpresion/print_agent_simple.js` → `/srv/restropro/backend/restropro-saas-backend-1.8.0/AgentImpresion/`

4. Conéctese al servidor mediante SSH y reinicie el servicio:
   ```bash
   ssh root@apilimonysal.yeradsystems.com
   cd /srv/restropro/backend/restropro-saas-backend-1.8.0
   pm2 restart restropro-api
   ```

5. Reinicie el agente de impresión en cada computadora cliente.

### Opción 3: Actualizar Manualmente

1. Copie los siguientes archivos al servidor VPS (usando SCP o SFTP):
   - `src/middlewares/auth.middleware.js` → `/srv/restropro/backend/restropro-saas-backend-1.8.0/src/middlewares/`
   - `src/controllers/printer_routing.controller.js` → `/srv/restropro/backend/restropro-saas-backend-1.8.0/src/controllers/`
   - `AgentImpresion/print_agent_simple.js` → `/srv/restropro/backend/restropro-saas-backend-1.8.0/AgentImpresion/`

2. Reinicie el servidor backend en el VPS:
   ```bash
   # Conéctese al servidor VPS mediante SSH
   ssh root@apilimonysal.yeradsystems.com
   
   # Navegue al directorio del backend
   cd /srv/restropro/backend/restropro-saas-backend-1.8.0
   
   # Reinicie el servicio usando PM2
   pm2 restart restropro-api
   
   # Verifique que el servicio esté funcionando
   pm2 status
   ```

3. Reinicie el agente de impresión en cada computadora cliente donde esté instalado:
   - **En Windows**: Cierre y vuelva a abrir el programa `print_agent_simple.js`
   - **En Linux**: Ejecute `systemctl restart print-agent` o reinicie el servicio correspondiente

## Configuración de la Base de Datos

El backend necesita conectarse a la base de datos MySQL que está alojada en el servidor del frontend. Para configurar esta conexión:

1. Edite el archivo `.env` en el servidor VPS:
   ```bash
   nano /srv/restropro/backend/restropro-saas-backend-1.8.0/.env
   ```

2. Actualice la línea `DATABASE_URL` con los datos de conexión correctos:
   ```
   DATABASE_URL=mysql://ui17108657_restlimonysal:tu_contraseña@72.60.65.18:3306/ui17108657_restlimonysal
   ```
   Reemplace:
   - `tu_contraseña`: Contraseña del usuario MySQL (solicitar al administrador del hosting)
   
   Los demás datos ya están configurados correctamente:
   - Usuario: `ui17108657_restlimonysal`
   - Host: `72.60.65.18` (o alternativamente `2a02:4780:2d:4913::1` para IPv6)
   - Base de datos: `ui17108657_restlimonysal`

3. Guarde el archivo y salga del editor.

4. Pruebe la conexión a la base de datos:
   ```bash
   cd /srv/restropro/backend/restropro-saas-backend-1.8.0
   node test_db_connection.js
   ```

5. Reinicie el servicio del backend:
   ```bash
   pm2 restart restropro-api
   ```

## Verificación

### En el Servidor VPS

Para verificar que la actualización del servidor se ha realizado correctamente:

1. Conéctese al servidor VPS mediante SSH:
   ```bash
   ssh root@apilimonysal.yeradsystems.com
   ```

2. Verifique que el servicio esté funcionando:
   ```bash
   pm2 status restropro-api
   ```
   Debería mostrar el servicio como "online" y sin errores.

3. Revise los logs del servidor para confirmar que no hay errores:
   ```bash
   pm2 logs restropro-api --lines 50
   ```
   Busque mensajes como "✅ Agente autenticado con tenant_id: 1" que indican que el middleware está funcionando correctamente.

### En los Clientes

Para verificar que el agente de impresión funciona correctamente:

1. Ejecute el agente de impresión en cada computadora cliente.

2. Observe los logs del agente y verifique que:
   - No aparezcan errores 500 (Internal Server Error) o 401 (Unauthorized)
   - Aparezcan mensajes como "✅ Endpoint activo: https://apilimonysal.yeradsystems.com/api/v1/printer-agent/jobs/pending?tenant_id=1"

3. Realice una prueba de impresión desde el sistema para confirmar que todo el flujo funciona correctamente.

## Contacto y Soporte Técnico

Si encuentra algún problema durante la actualización o después de ella, por favor contacte al soporte técnico:

- **Email**: soporte@yeradsystems.com
- **WhatsApp**: +1234567890
- **Horario de atención**: Lunes a Viernes, 9:00 AM - 6:00 PM (GMT-6)

### Información a proporcionar al contactar soporte

1. **Logs del servidor**: Ejecute `pm2 logs restropro-api --lines 100 > logs_servidor.txt` y envíe el archivo generado.
2. **Logs del agente**: Envíe el archivo `agente_impresion.log` ubicado en la carpeta del agente.
3. **Descripción detallada del problema**: Incluya cualquier mensaje de error que aparezca.
4. **Pasos para reproducir**: Describa exactamente qué estaba haciendo cuando ocurrió el error.