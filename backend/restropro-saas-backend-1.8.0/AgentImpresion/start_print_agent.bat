@echo off
echo ========================================
echo   AGENTE DE IMPRESION LOCAL - INICIO
echo ========================================
echo.

REM Verificar que Node.js está instalado
node --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js no está instalado o no está en el PATH
    echo Descarga e instala Node.js desde: https://nodejs.org/
    pause
    exit /b 1
)

echo Node.js detectado: 
node --version

echo.
echo Iniciando agente de impresion...
echo Presiona Ctrl+C para detener
echo.

REM Cambiar al directorio del script
cd /d "%~dp0"

REM Ejecutar el agente con módulos nativos (sin dependencias externas)
node print_agent_native.js

echo.
echo Agente detenido.
pause
