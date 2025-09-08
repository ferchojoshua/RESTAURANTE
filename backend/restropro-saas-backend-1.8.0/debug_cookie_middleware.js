const axios = require('axios');
const fs = require('fs');

// Configuración
const BASE_URL = 'http://localhost:3000';
const credentials = {
    username: 'admin@local.test',
    password: '123456'
};

async function debugCookieMiddleware() {
    console.log('=== DEBUG COOKIE MIDDLEWARE ===\n');
    
    try {
        // 1. Login y obtener cookies
        console.log('1. Realizando login con credenciales:', credentials);
        const loginResponse = await axios.post(`${BASE_URL}/api/v1/auth/signin`, credentials, {
            withCredentials: true,
            validateStatus: () => true
        });
        
        console.log('Status:', loginResponse.status);
        console.log('Headers Set-Cookie:', loginResponse.headers['set-cookie']);
        console.log('Response data:', JSON.stringify(loginResponse.data, null, 2));
        
        if (loginResponse.status !== 200) {
            throw new Error('Login failed');
        }
        
        // Extraer cookies del response
        const cookies = loginResponse.headers['set-cookie'];
        let cookieHeader = '';
        let accessToken = '';
        let refreshToken = '';
        
        if (cookies) {
            cookieHeader = cookies.map(cookie => cookie.split(';')[0]).join('; ');
            console.log('\nCookie header construido:', cookieHeader);
            
            // Extraer tokens específicos
            cookies.forEach(cookie => {
                if (cookie.startsWith('accessToken=')) {
                    accessToken = cookie.split('=')[1].split(';')[0];
                }
                if (cookie.startsWith('refreshToken=')) {
                    refreshToken = cookie.split('=')[1].split(';')[0];
                }
            });
            
            console.log('\nTokens extraídos:');
            console.log('Access Token:', accessToken ? 'Presente (' + accessToken.substring(0, 20) + '...)' : 'No encontrado');
            console.log('Refresh Token:', refreshToken ? 'Presente (' + refreshToken.substring(0, 20) + '...)' : 'No encontrado');
        }
        
        // 2. Crear endpoint de debug en el middleware
        console.log('\n2. Probando endpoint de debug de middleware...');
        
        // Primero vamos a probar con las cookies
        const debugResponse = await axios.get(`${BASE_URL}/api/v1/printer-routing/stations`, {
            headers: {
                'Cookie': cookieHeader,
                'Content-Type': 'application/json'
            },
            validateStatus: () => true
        });
        
        console.log('\nRespuesta del endpoint con cookies:');
        console.log('Status:', debugResponse.status);
        console.log('Response:', JSON.stringify(debugResponse.data, null, 2));
        
        // 3. Probar con Authorization header
        if (accessToken) {
            console.log('\n3. Probando con Authorization header...');
            const authHeaderResponse = await axios.get(`${BASE_URL}/api/v1/printer-routing/stations`, {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json'
                },
                validateStatus: () => true
            });
            
            console.log('Status con Authorization header:', authHeaderResponse.status);
            console.log('Response:', JSON.stringify(authHeaderResponse.data, null, 2));
        }
        
        // 4. Probar endpoint de debug específico
        console.log('\n4. Creando endpoint de debug específico...');
        
        // Vamos a hacer una petición a un endpoint que nos muestre qué está recibiendo el middleware
        const debugMiddlewareResponse = await axios.get(`${BASE_URL}/api/v1/auth/debug-cookies`, {
            headers: {
                'Cookie': cookieHeader,
                'Content-Type': 'application/json'
            },
            validateStatus: () => true
        });
        
        console.log('\nRespuesta del debug de cookies:');
        console.log('Status:', debugMiddlewareResponse.status);
        console.log('Response:', JSON.stringify(debugMiddlewareResponse.data, null, 2));
        
    } catch (error) {
        console.error('Error en debug:', error.message);
        if (error.response) {
            console.error('Response status:', error.response.status);
            console.error('Response data:', error.response.data);
        }
    }
}

// Ejecutar debug
debugCookieMiddleware().then(() => {
    console.log('\n=== DEBUG COMPLETADO ===');
}).catch(console.error);