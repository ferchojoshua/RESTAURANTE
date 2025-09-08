@echo off
echo Subiendo controlador de autenticacion...

echo user root Yeradsystem0512.. > temp_auth.txt
echo binary >> temp_auth.txt
echo cd /srv/restropro/backend/restropro-saas-backend-1.8.0/src/controllers >> temp_auth.txt
echo put src\controllers\auth.controller.js >> temp_auth.txt
echo cd /srv/restropro/backend/restropro-saas-backend-1.8.0/src/middlewares >> temp_auth.txt
echo put src\middlewares\auth.middleware.js >> temp_auth.txt
echo cd /srv/restropro/backend/restropro-saas-backend-1.8.0 >> temp_auth.txt
echo put .env >> temp_auth.txt
echo quit >> temp_auth.txt

ftp -s:temp_auth.txt apilimonysal.yeradsystems.com

del temp_auth.txt
echo Archivos de autenticacion subidos!
pause