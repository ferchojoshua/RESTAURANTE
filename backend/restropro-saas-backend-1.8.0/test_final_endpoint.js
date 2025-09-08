const http = require('http');
const querystring = require('querystring');

// Función para hacer login y obtener cookies
function login() {
    return new Promise((resolve, reject) => {
        const postData = querystring.stringify({
            username: 'admin@local.test',
            password: '123456'
        });

        const options = {
            hostname: 'localhost',
            port: 3002,
            path: '/api/v1/auth/signin',
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Content-Length': Buffer.byteLength(postData)
            }
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });
            res.on('end', () => {
                console.log('Login response status:', res.statusCode);
                console.log('Login response:', data);
                
                // Extraer cookies del header Set-Cookie
                const cookies = res.headers['set-cookie'];
                if (cookies) {
                    resolve(cookies.join('; '));
                } else {
                    reject('No se encontraron cookies en la respuesta');
                }
            });
        });

        req.on('error', (e) => {
            reject(`Error en login: ${e.message}`);
        });

        req.write(postData);
        req.end();
    });
}

// Función para probar el endpoint de category assignments
function testCategoryAssignments(cookies) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 3002,
            path: '/api/v1/printer-routing/assignments?tenant_id=16',
            method: 'GET',
            headers: {
                'Cookie': cookies
            }
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });
            res.on('end', () => {
                console.log('\nCategory assignments response status:', res.statusCode);
                console.log('Category assignments response:', data);
                resolve(data);
            });
        });

        req.on('error', (e) => {
            reject(`Error en category assignments: ${e.message}`);
        });

        req.end();
    });
}

// Ejecutar las pruebas
async function runTests() {
    try {
        console.log('=== INICIANDO PRUEBAS ===');
        
        // Hacer login
        console.log('1. Haciendo login...');
        const cookies = await login();
        console.log('✅ Login exitoso, cookies obtenidas');
        
        // Probar endpoint
        console.log('\n2. Probando endpoint de category assignments...');
        const result = await testCategoryAssignments(cookies);
        console.log('✅ Endpoint probado exitosamente');
        
        console.log('\n=== PRUEBAS COMPLETADAS ===');
        
    } catch (error) {
        console.error('❌ Error en las pruebas:', error);
        process.exit(1);
    }
}

runTests();