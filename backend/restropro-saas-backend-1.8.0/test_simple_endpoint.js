// Script simple para probar el endpoint de category assignments
const http = require('http');

// Hacer una petición simple al endpoint
const options = {
    hostname: 'localhost',
    port: 3002,
    path: '/api/v1/printer-routing/assignments?tenant_id=16',
    method: 'GET',
    headers: {
        'Content-Type': 'application/json'
    }
};

console.log('🧪 Probando endpoint de category assignments...');
console.log('📍 URL:', `http://${options.hostname}:${options.port}${options.path}`);

const req = http.request(options, (res) => {
    let data = '';
    
    res.on('data', (chunk) => {
        data += chunk;
    });
    
    res.on('end', () => {
        console.log('\n📊 Respuesta del servidor:');
        console.log('🔢 Código de estado:', res.statusCode);
        console.log('📋 Headers:', JSON.stringify(res.headers, null, 2));
        console.log('📄 Contenido:', data);
        
        if (res.statusCode === 200) {
            console.log('\n✅ Endpoint funcionando correctamente!');
        } else if (res.statusCode === 401) {
            console.log('\n⚠️ Error 401: Se requiere autenticación');
        } else if (res.statusCode === 500) {
            console.log('\n❌ Error 500: Error interno del servidor');
        } else {
            console.log(`\n⚠️ Código de estado inesperado: ${res.statusCode}`);
        }
    });
});

req.on('error', (e) => {
    console.error('❌ Error en la petición:', e.message);
});

req.end();