@echo off
echo ========================================
echo   INSTALACION DEL AGENTE DE IMPRESION
echo ========================================
echo.

REM Verificar que Node.js está instalado
node --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js no está instalado
    echo.
    echo Por favor instale Node.js desde: https://nodejs.org/
    echo Descargue la version LTS (recomendada)
    echo.
    pause
    exit /b 1
)

echo Node.js detectado: 
node --version
echo.

echo Instalando dependencias...
npm install

echo.
echo ========================================
echo   INSTALACION COMPLETADA
echo ========================================
echo.
echo Para ejecutar el agente:
echo 1. Hacer doble clic en "start_print_agent.bat"
echo 2. Ingresar sus credenciales del sistema
echo 3. Mantener abierto durante el trabajo
echo.
pause
