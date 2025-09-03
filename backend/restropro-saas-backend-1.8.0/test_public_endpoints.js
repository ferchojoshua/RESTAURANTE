// SCRIPT PARA PROBAR LOS ENDPOINTS PÚBLICOS
// Ejecutar después de subir al VPS para verificar que funcionan

const fetch = require('node-fetch');

const BACKEND_URL = 'https://apilimonysai.yeradsystems.com';

async function testPublicEndpoints() {
    console.log('🧪 Probando endpoints públicos...');
    console.log(`📡 Backend: ${BACKEND_URL}`);
    console.log('');

    try {
        // 1. Probar obtener trabajos pendientes
        console.log('1️⃣ Probando: GET /api/v1/printer-routing/public/jobs/pending');
        
        const response = await fetch(`${BACKEND_URL}/api/v1/printer-routing/public/jobs/pending`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        console.log(`   Status: ${response.status}`);
        
        if (response.ok) {
            const jobs = await response.json();
            console.log(`   ✅ Respuesta exitosa: ${jobs.length || 0} trabajos pendientes`);
        } else {
            console.log(`   ❌ Error: ${response.statusText}`);
        }

        console.log('');

        // 2. Probar endpoint de completado (con ID falso)
        console.log('2️⃣ Probando: POST /api/v1/printer-routing/public/jobs/999/complete');
        
        const completeResponse = await fetch(`${BACKEND_URL}/api/v1/printer-routing/public/jobs/999/complete`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        console.log(`   Status: ${completeResponse.status}`);
        
        if (completeResponse.status === 404) {
            console.log(`   ✅ Endpoint funciona (404 esperado para ID inexistente)`);
        } else if (completeResponse.ok) {
            console.log(`   ✅ Endpoint funciona correctamente`);
        } else {
            console.log(`   ❌ Error: ${completeResponse.statusText}`);
        }

        console.log('');

        // 3. Probar endpoint de fallo (con ID falso)
        console.log('3️⃣ Probando: POST /api/v1/printer-routing/public/jobs/999/failed');
        
        const failedResponse = await fetch(`${BACKEND_URL}/api/v1/printer-routing/public/jobs/999/failed`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ error: 'Test error' })
        });

        console.log(`   Status: ${failedResponse.status}`);
        
        if (failedResponse.status === 404) {
            console.log(`   ✅ Endpoint funciona (404 esperado para ID inexistente)`);
        } else if (failedResponse.ok) {
            console.log(`   ✅ Endpoint funciona correctamente`);
        } else {
            console.log(`   ❌ Error: ${failedResponse.statusText}`);
        }

        console.log('');
        console.log('🎯 Prueba completada');

    } catch (error) {
        console.error('❌ Error de conexión:', error.message);
    }
}

// Ejecutar prueba
testPublicEndpoints();
