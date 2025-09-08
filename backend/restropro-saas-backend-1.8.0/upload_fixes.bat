@echo off
echo Subiendo archivos corregidos a produccion...

REM Subir controlador corregido
echo Subiendo controlador de printer_routing...
pscp -scp src\controllers\printer_routing.controller.js root@apilimonysal.yeradsystems.com:/srv/restropro/backend/restropro-saas-backend-1.8.0/src/controllers/
if %ERRORLEVEL% neq 0 (
    echo Error al subir controlador
    pause
    exit /b 1
)

REM Subir rutas corregidas
echo Subiendo rutas de printer_routing...
pscp -scp src\routes\printer_routing.routes.js root@apilimonysal.yeradsystems.com:/srv/restropro/backend/restropro-saas-backend-1.8.0/src/routes/
if %ERRORLEVEL% neq 0 (
    echo Error al subir rutas
    pause
    exit /b 1
)

REM Subir archivo .env actualizado
echo Subiendo archivo .env...
pscp -scp .env root@apilimonysal.yeradsystems.com:/srv/restropro/backend/restropro-saas-backend-1.8.0/
if %ERRORLEVEL% neq 0 (
    echo Error al subir .env
    pause
    exit /b 1
)

REM Reiniciar servidor
echo Reiniciando servidor...
plink -ssh root@apilimonysal.yeradsystems.com "cd /srv/restropro/backend/restropro-saas-backend-1.8.0 && pm2 restart restropro-api"

echo Archivos subidos y servidor reiniciado correctamente
pause