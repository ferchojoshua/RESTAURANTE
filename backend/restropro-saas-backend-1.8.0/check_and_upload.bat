@echo off
echo Verificando y subiendo controlador...
echo.

REM Crear archivo temporal con el contenido
echo user root Yeradsystem0512.. > temp_ftp.txt
echo binary >> temp_ftp.txt
echo cd /srv/restropro/backend/restropro-saas-backend-1.8.0/src/controllers >> temp_ftp.txt
echo put src\controllers\printer_routing.controller.js >> temp_ftp.txt
echo quit >> temp_ftp.txt

REM Intentar subir via FTP
echo Subiendo controlador via FTP...
ftp -s:temp_ftp.txt apilimonysal.yeradsystems.com

REM Limpiar archivo temporal
del temp_ftp.txt

echo Proceso completado.
pause