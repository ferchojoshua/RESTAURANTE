@echo off
REM Script completo para subir TODOS los cambios al servidor de producción usando FTP

echo ===================================================
echo 🚀 SUBIDA COMPLETA DE CAMBIOS - FTP
echo ===================================================
echo.

REM Configuración
set SERVIDOR=apilimonysal.yeradsystems.com
set USUARIO=root
set CONTRASENA=Yeradsystem0512..
set DESTINO=/srv/restropro/backend/restropro-saas-backend-1.8.0
set PLINK_PATH=C:\Program Files\PuTTY\plink.exe

echo Configuracion:
echo - Servidor FTP: %SERVIDOR%
echo - Usuario FTP: %USUARIO%
echo - Directorio destino: %DESTINO%
echo.

REM Crear archivo de comandos FTP completo
echo user %USUARIO% %CONTRASENA%> ftp_commands_full.txt
echo binary>> ftp_commands_full.txt

REM Subir archivo .env
echo cd %DESTINO%>> ftp_commands_full.txt
echo put .env>> ftp_commands_full.txt

REM Subir middlewares
echo cd %DESTINO%/src/middlewares>> ftp_commands_full.txt
echo put src\middlewares\auth.middleware.js>> ftp_commands_full.txt
echo put src\middlewares\agent_auth.middleware.js>> ftp_commands_full.txt

REM Subir controladores principales
echo cd %DESTINO%/src/controllers>> ftp_commands_full.txt
echo put src\controllers\printer_routing.controller.js>> ftp_commands_full.txt
echo put src\controllers\auth.controller.js>> ftp_commands_full.txt
echo put src\controllers\pos.controller.js>> ftp_commands_full.txt
echo put src\controllers\orders.controller.js>> ftp_commands_full.txt
echo put src\controllers\user.controller.js>> ftp_commands_full.txt
echo put src\controllers\printer_sync.controller.js>> ftp_commands_full.txt
echo put src\controllers\usb_printer.controller.js>> ftp_commands_full.txt

REM Subir rutas principales
echo cd %DESTINO%/src/routes>> ftp_commands_full.txt
echo put src\routes\auth.routes.js>> ftp_commands_full.txt
echo put src\routes\pos.routes.js>> ftp_commands_full.txt
echo put src\routes\orders.routes.js>> ftp_commands_full.txt
echo put src\routes\user.routes.js>> ftp_commands_full.txt
echo put src\routes\printer_routing.routes.js>> ftp_commands_full.txt
echo put src\routes\printer_agent.routes.js>> ftp_commands_full.txt
echo put src\routes\printer_sync.routes.js>> ftp_commands_full.txt
echo put src\routes\usb_printer.routes.js>> ftp_commands_full.txt
echo put src\routes\superadmin.routes.js>> ftp_commands_full.txt

REM Subir AgentImpresion
echo cd %DESTINO%/AgentImpresion>> ftp_commands_full.txt
echo put AgentImpresion\print_agent_simple.js>> ftp_commands_full.txt
echo put AgentImpresion\agent_auth.js>> ftp_commands_full.txt

REM Subir utils
echo cd %DESTINO%/src/utils>> ftp_commands_full.txt
echo put src\utils\socket.js>> ftp_commands_full.txt

echo quit>> ftp_commands_full.txt

echo 📁 Subiendo TODOS los archivos modificados mediante FTP...
echo.

REM Ejecutar comandos FTP
ftp -s:ftp_commands_full.txt %SERVIDOR%

REM Verificar si la transferencia fue exitosa
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir los archivos mediante FTP
    del ftp_commands_full.txt
    pause
    exit /b 1
)

REM Eliminar archivo de comandos FTP
del ftp_commands_full.txt

echo ✅ TODOS los archivos subidos correctamente mediante FTP

REM Reiniciar el servicio si plink está disponible
if exist "%PLINK_PATH%" (
    echo 🔄 Reiniciando el servidor...
    "%PLINK_PATH%" %USUARIO%@%SERVIDOR% "cd %DESTINO% && pm2 restart restropro-api"
    
    if %ERRORLEVEL% neq 0 (
        echo ⚠️ No se pudo reiniciar el servicio automáticamente
        echo Por favor, conéctese al servidor mediante SSH y ejecute:
        echo cd %DESTINO% ^&^& pm2 restart restropro-api
    ) else (
        echo ✅ Servicio reiniciado correctamente
    )
) else (
    echo ⚠️ No se pudo reiniciar el servicio automáticamente
    echo Por favor, conéctese al servidor mediante SSH y ejecute:
    echo cd %DESTINO% ^&^& pm2 restart restropro-api
)

echo ===================================================
echo ✅ SUBIDA COMPLETA FINALIZADA
echo ===================================================
echo.
echo Archivos subidos:
echo - .env (configuración de producción)
echo - Middlewares de autenticación
echo - Controladores principales (auth, pos, orders, users, printers)
echo - Rutas principales
echo - Agente de impresión
echo - Utilidades (socket)
echo.
echo PASOS SIGUIENTES:
echo 1. Verificar que el login funcione correctamente
echo 2. Probar la detección de impresoras
echo 3. Realizar una prueba de impresión completa
echo.
echo Presione cualquier tecla para salir...
pause > nul