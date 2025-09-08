const http = require('http');
const querystring = require('querystring');

let authToken = null;

// Función para hacer login y obtener token
const login = () => {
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

        console.log('🔐 Haciendo login...');
        
        const req = http.request(options, (res) => {
            let data = '';
            
            res.on('data', (chunk) => {
                data += chunk;
            });
            
            res.on('end', () => {
                if (res.statusCode === 200) {
                    try {
                        const response = JSON.parse(data);
                        if (response.success && response.token) {
                            authToken = response.token;
                            console.log('✅ Login exitoso, token obtenido');
                            resolve(authToken);
                        } else {
                            reject(new Error('Login falló: ' + data));
                        }
                    } catch (e) {
                        reject(new Error('Error parseando respuesta de login: ' + e.message));
                    }
                } else {
                    reject(new Error(`Login falló con status ${res.statusCode}: ${data}`));
                }
            });
        });
        
        req.on('error', (error) => {
            reject(error);
        });
        
        req.write(postData);
        req.end();
    });
};

// Función para probar el endpoint de category assignments
const testCategoryAssignments = (token) => {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 3002,
            path: '/api/v1/printer-routing/assignments',
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': `authToken=${token}`
            }
        };

        console.log('🔍 Probando endpoint: GET /api/v1/printer-routing/assignments');
        
        const req = http.request(options, (res) => {
            console.log(`📊 Status Code: ${res.statusCode}`);
            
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
                        resolve(jsonData);
                    } catch (e) {
                        console.log('⚠️ Respuesta no es JSON válido');
                        resolve(data);
                    }
                } else if (res.statusCode === 500) {
                    console.log('❌ Error 500 - El problema persiste');
                    reject(new Error('Error 500: ' + data));
                } else {
                    console.log(`⚠️ Status code inesperado: ${res.statusCode}`);
                    reject(new Error(`Status ${res.statusCode}: ${data}`));
                }
            });
        });
        
        req.on('error', (error) => {
            reject(error);
        });
        
        req.end();
    });
};

// Ejecutar el test completo
async function runTest() {
    try {
        // Paso 1: Login
        const token = await login();
        
        // Paso 2: Probar endpoint
        await testCategoryAssignments(token);
        
        console.log('🎉 ¡Prueba completada exitosamente!');
        process.exit(0);
        
    } catch (error) {
        console.error('💥 Error en la prueba:', error.message);
        process.exit(1);
    }
}

runTest();