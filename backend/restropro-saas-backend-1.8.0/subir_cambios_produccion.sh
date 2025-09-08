#!/bin/bash

# Script para subir los cambios al servidor de producción

echo "🚀 Subiendo cambios al servidor de producción..."

# Directorio de destino en el servidor
DESTINO="/srv/restropro/backend/restropro-saas-backend-1.8.0"

# Archivos a subir
echo "📁 Copiando archivos modificados..."

# Middleware de autenticación
scp src/middlewares/auth.middleware.js root@apilimonysal.yeradsystems.com:$DESTINO/src/middlewares/
echo "✅ Middleware de autenticación actualizado"

# Controlador de impresión
scp src/controllers/printer_routing.controller.js root@apilimonysal.yeradsystems.com:$DESTINO/src/controllers/
echo "✅ Controlador de impresión actualizado"

# Agente de impresión
scp AgentImpresion/print_agent_simple.js root@apilimonysal.yeradsystems.com:$DESTINO/AgentImpresion/
echo "✅ Agente de impresión actualizado"

# Reiniciar el servidor
echo "🔄 Reiniciando el servidor..."
ssh root@apilimonysal.yeradsystems.com "cd $DESTINO && pm2 restart restropro-api"

echo "✅ Cambios subidos y servidor reiniciado correctamente"
echo "📝 Recuerda reiniciar el agente de impresión en el cliente"