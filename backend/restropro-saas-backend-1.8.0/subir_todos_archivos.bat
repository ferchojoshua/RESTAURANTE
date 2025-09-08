@echo off
REM Script completo para subir todos los archivos modificados al servidor de producción

echo ===================================================
echo 🚀 SUBIDA COMPLETA DE ARCHIVOS - PRODUCCION
echo ===================================================
echo.

REM Configuración
set SERVIDOR=apilimonysal.yeradsystems.com
set USUARIO=root
set DESTINO=/srv/restropro/backend/restropro-saas-backend-1.8.0

echo Configuracion:
echo - Servidor: %SERVIDOR%
echo - Usuario: %USUARIO%
echo - Directorio destino: %DESTINO%
echo.

echo 📁 Subiendo archivos críticos...

REM Archivo de configuración .env
echo Subiendo configuración .env...
scp .env %USUARIO%@%SERVIDOR%:%DESTINO%/
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir .env
) else (
    echo ✅ Configuración .env actualizada
)

REM Controlador de autenticación
echo Subiendo controlador de autenticación...
scp src\controllers\auth.controller.js %USUARIO%@%SERVIDOR%:%DESTINO%/src/controllers/
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir auth.controller.js
) else (
    echo ✅ Controlador de autenticación actualizado
)

REM Middleware de autenticación
echo Subiendo middleware de autenticación...
scp src\middlewares\auth.middleware.js %USUARIO%@%SERVIDOR%:%DESTINO%/src/middlewares/
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir auth.middleware.js
) else (
    echo ✅ Middleware de autenticación actualizado
)

REM Controlador de impresión
echo Subiendo controlador de impresión...
scp src\controllers\printer_routing.controller.js %USUARIO%@%SERVIDOR%:%DESTINO%/src/controllers/
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir printer_routing.controller.js
) else (
    echo ✅ Controlador de impresión actualizado
)

REM Agente de impresión
echo Subiendo agente de impresión...
scp AgentImpresion\print_agent_simple.js %USUARIO%@%SERVIDOR%:%DESTINO%/AgentImpresion/
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir print_agent_simple.js
) else (
    echo ✅ Agente de impresión actualizado
)

REM Archivo principal index.js
echo Subiendo archivo principal...
scp index.js %USUARIO%@%SERVIDOR%:%DESTINO%/
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir index.js
) else (
    echo ✅ Archivo principal actualizado
)

REM Package.json
echo Subiendo package.json...
scp package.json %USUARIO%@%SERVIDOR%:%DESTINO%/
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir package.json
) else (
    echo ✅ Package.json actualizado
)

REM Rutas principales
echo Subiendo rutas...
scp src\routes\*.js %USUARIO%@%SERVIDOR%:%DESTINO%/src/routes/
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir rutas
) else (
    echo ✅ Rutas actualizadas
)

REM Modelos
echo Subiendo modelos...
scp src\models\*.js %USUARIO%@%SERVIDOR%:%DESTINO%/src/models/
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir modelos
) else (
    echo ✅ Modelos actualizados
)

REM Servicios
echo Subiendo servicios...
scp src\services\*.js %USUARIO%@%SERVIDOR%:%DESTINO%/src/services/
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al subir servicios
) else (
    echo ✅ Servicios actualizados
)

REM Reiniciar el servidor
echo 🔄 Reiniciando el servidor...
ssh %USUARIO%@%SERVIDOR% "cd %DESTINO% && pm2 restart restropro-api"
if %ERRORLEVEL% neq 0 (
    echo ❌ Error al reiniciar el servidor
) else (
    echo ✅ Servidor reiniciado correctamente
)

echo ===================================================
echo ✅ SUBIDA COMPLETA FINALIZADA
echo ===================================================
echo.
echo Todos los archivos han sido subidos al servidor de producción.
echo El servidor ha sido reiniciado.
echo.
echo Presione cualquier tecla para salir...
pause > nul