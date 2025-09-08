#!/bin/bash

# Asegurarse de que estamos en el directorio correcto
cd "$(dirname "$0")"

# Verificar si PM2 está instalado
if ! command -v pm2 &> /dev/null; then
    echo "PM2 no está instalado. Instalando..."
    npm install -g pm2
fi

# Detener la instancia anterior si existe
pm2 stop restropro-backend 2>/dev/null || true
pm2 delete restropro-backend 2>/dev/null || true

# Iniciar la aplicación con PM2
echo "Iniciando el backend con PM2..."
pm2 start index.js --name restropro-backend --time

# Guardar la configuración de PM2 para que se inicie automáticamente después de un reinicio
pm2 save

echo "Backend iniciado correctamente con PM2. Puedes verificar el estado con 'pm2 status'"
echo "Para ver los logs en tiempo real, ejecuta 'pm2 logs restropro-backend'"