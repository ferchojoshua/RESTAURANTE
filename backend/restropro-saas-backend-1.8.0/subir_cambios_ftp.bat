@echo off
REM Script para subir los cambios al servidor de producción usando FTP

echo ===================================================
echo 🚀 ACTUALIZACION DEL AGENTE DE IMPRESION - FTP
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

REM Verificar si plink está instalado para el reinicio del servicio
if not exist "%PLINK_PATH%" (
    echo ⚠️ Advertencia: No se encontró plink.exe. No se podrá reiniciar el servicio automáticamente.
    echo Puedes descargarlo desde: https://www.putty.org/
    echo.
)

REM Crear archivo de comandos FTP
echo user %USUARIO% %CONTRASENA%> ftp_commands.txt
echo binary>> ftp_commands.txt
echo cd %DESTINO%>> ftp_commands.txt
echo put .env>> ftp_commands.txt
echo cd %DESTINO%/src/middlewares>> ftp_commands.txt
echo put src\middlewares\auth.middleware.js>> ftp_commands.txt
echo cd %DESTINO%/src/controllers>> ftp_commands.txt
echo put src\controllers\printer_routing.controller.js>> ftp_commands.txt
echo cd %DESTINO%/AgentImpresion>> ftp_commands.txt
echo put AgentImpresion\print_agent_simple.js>> ftp_commands.txt
echo quit>> ftp_commands.txt

echo 📁 Subiendo archivos mediante FTP...

REM Ejecutar comandos FTP
ftp -s:ftp_commands.txt %SERVIDOR%

REM Verificar si la transferencia fue exitosa
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir los archivos mediante FTP
    del ftp_commands.txt
    pause
    exit /b 1
)

REM Eliminar archivo de comandos FTP
del ftp_commands.txt

echo ✅ Archivos subidos correctamente mediante FTP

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
echo ✅ ACTUALIZACION COMPLETADA
echo ===================================================
echo.
echo Resumen de acciones realizadas:
echo 1. Se subieron los archivos al servidor mediante FTP
echo 2. Se intentó reiniciar el servicio del backend
echo.
echo PASOS SIGUIENTES:
echo 1. Reinicie el agente de impresión en cada computadora cliente
echo 2. Verifique que no aparezcan errores en los logs del agente
echo 3. Realice una prueba de impresión para confirmar que todo funciona
echo.
echo Para más información, consulte el archivo:
echo INSTRUCCIONES_ACTUALIZACION_AGENTE.md
echo.
echo Presione cualquier tecla para salir...
pause > nul