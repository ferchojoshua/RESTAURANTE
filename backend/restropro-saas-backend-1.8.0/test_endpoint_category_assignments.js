const http = require('http');

const testEndpoint = () => {
    const options = {
        hostname: 'localhost',
        port: 3002,
        path: '/api/v1/printer-routing/assignments',
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
            'Cookie': 'authToken=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOjEsInRlbmFudElkIjoxNiwidXNlcm5hbWUiOiJhZG1pbkBsb2NhbC50ZXN0IiwiaWF0IjoxNzM3MDM5NzI2LCJleHAiOjE3MzcxMjYxMjZ9.Ej8Ej8Ej8Ej8Ej8Ej8Ej8Ej8Ej8Ej8Ej8Ej8Ej8Ej8'
        }
    };

    console.log('🔍 Probando endpoint: GET /api/v1/printer-routing/assignments');
    console.log('🌐 URL completa: http://localhost:3002/api/v1/printer-routing/assignments');
    
    const req = http.request(options, (res) => {
        console.log(`📊 Status Code: ${res.statusCode}`);
        console.log(`📋 Headers:`, res.headers);
        
        let data = '';
        
        res.on('data', (chunk) => {
            data += chunk;
        });
        
        res.on('end', () => {
            console.log('📄 Response Body:', data);
            
            if (res.statusCode === 200) {
                console.log('✅ ¡Endpoint funcionando correctamente!');
                try {
                    const jsonData = JSON.parse(data);
                    console.log('📊 Datos parseados:', JSON.stringify(jsonData, null, 2));
                } catch (e) {
                    console.log('⚠️ Respuesta no es JSON válido');
                }
            } else if (res.statusCode === 500) {
                console.log('❌ Error 500 - El problema persiste');
            } else {
                console.log(`⚠️ Status code inesperado: ${res.statusCode}`);
            }
            
            process.exit(res.statusCode === 200 ? 0 : 1);
        });
    });
    
    req.on('error', (error) => {
        console.error('💥 Error en la petición:', error.message);
        process.exit(1);
    });
    
    req.end();
};

testEndpoint();