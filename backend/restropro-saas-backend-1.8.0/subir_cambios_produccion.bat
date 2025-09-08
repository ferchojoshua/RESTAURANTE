@echo off
REM Script para subir los cambios al servidor de producción usando pscp (PuTTY SCP)

echo ===================================================
echo 🚀 ACTUALIZACION DEL AGENTE DE IMPRESION - PRODUCCION
echo ===================================================
echo.

REM Configuración
set SERVIDOR=apilimonysal.yeradsystems.com
set USUARIO=root
set DESTINO=/srv/restropro/backend/restropro-saas-backend-1.8.0
set PSCP_PATH=C:\Program Files\PuTTY\pscp.exe
set PLINK_PATH=C:\Program Files\PuTTY\plink.exe

echo Configuracion:
echo - Servidor: %SERVIDOR%
echo - Usuario: %USUARIO%
echo - Directorio destino: %DESTINO%
echo.

REM Verificar si pscp está instalado
if not exist "%PSCP_PATH%" (
    echo ❌ Error: No se encontró pscp.exe. Por favor, instala PuTTY.
    echo Puedes descargarlo desde: https://www.putty.org/
    pause
    exit /b 1
)

echo 📁 Copiando archivos modificados...

REM Middleware de autenticación
echo Subiendo middleware de autenticación...
"%PSCP_PATH%" -scp src\middlewares\auth.middleware.js %USUARIO%@%SERVIDOR%:%DESTINO%/src/middlewares/
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir el middleware de autenticación
    pause
    exit /b 1
)
echo ✅ Middleware de autenticación actualizado

REM Controlador de impresión
echo Subiendo controlador de impresión...
"%PSCP_PATH%" -scp src\controllers\printer_routing.controller.js %USUARIO%@%SERVIDOR%:%DESTINO%/src/controllers/
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir el controlador de impresión
    pause
    exit /b 1
)
echo ✅ Controlador de impresión actualizado

REM Agente de impresión
echo Subiendo agente de impresión...
"%PSCP_PATH%" -scp AgentImpresion\print_agent_simple.js %USUARIO%@%SERVIDOR%:%DESTINO%/AgentImpresion/
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir el agente de impresión
    pause
    exit /b 1
)
echo ✅ Agente de impresión actualizado

REM Reiniciar el servidor
echo 🔄 Reiniciando el servidor...
"%PLINK_PATH%" %USUARIO%@%SERVIDOR% "cd %DESTINO% && pm2 restart restropro-api"
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al reiniciar el servidor
    pause
    exit /b 1
)

echo ===================================================
echo ✅ ACTUALIZACION COMPLETADA EXITOSAMENTE
echo ===================================================
echo.
echo Resumen de acciones realizadas:
echo 1. Se actualizaron los archivos en el servidor
echo 2. Se reinició el servicio del backend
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