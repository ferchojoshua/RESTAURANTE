const axios = require('axios');

async function testCookies() {
    console.log('=== TEST SIMPLE DE COOKIES ===');
    
    try {
        // Test básico de conexión
        console.log('1. Probando conexión básica...');
        const testResponse = await axios.get('http://localhost:3000/api/v1/auth/debug-cookies');
        console.log('Conexión OK, Status:', testResponse.status);
        console.log('Response:', testResponse.data);
        
        // Test de login
        console.log('\n2. Probando login...');
        const loginData = {
            username: 'admin@local.test',
            password: '123456'
        };
        
        const loginResponse = await axios.post('http://localhost:3000/api/v1/auth/signin', loginData);
        console.log('Login Status:', loginResponse.status);
        console.log('Login Response:', loginResponse.data);
        console.log('Set-Cookie headers:', loginResponse.headers['set-cookie']);
        
        // Test con cookies
        if (loginResponse.headers['set-cookie']) {
            const cookies = loginResponse.headers['set-cookie'].map(c => c.split(';')[0]).join('; ');
            console.log('\n3. Probando con cookies (sin middleware):', cookies);
            
            const cookieTestResponse = await axios.get('http://localhost:3000/api/v1/auth/debug-cookies', {
                headers: {
                    'Cookie': cookies
                }
            });
            
            console.log('Cookie Test Status:', cookieTestResponse.status);
            console.log('Cookie Test Response:', cookieTestResponse.data);
            
            // Test con middleware de autenticación
            console.log('\n4. Probando con cookies (CON middleware)...');
            
            const cookieAuthTestResponse = await axios.get('http://localhost:3000/api/v1/auth/debug-cookies-auth', {
                headers: {
                    'Cookie': cookies
                },
                validateStatus: () => true
            });
            
            console.log('Cookie Auth Test Status:', cookieAuthTestResponse.status);
            console.log('Cookie Auth Test Response:', cookieAuthTestResponse.data);
        }
        
    } catch (error) {
        console.error('Error:', error.message);
        if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Data:', error.response.data);
        }
    }
}

testCookies();