const axios = require('axios');
const fs = require('fs');

function log(message) {
    console.log(message);
    fs.appendFileSync('cookie_test_results.txt', message + '\n');
}

async function testCookieIssue() {
    // Limpiar archivo de resultados
    fs.writeFileSync('cookie_test_results.txt', '');
    
    try {
        log('🔍 Diagnosticando problema de cookies...');
        
        // Crear una instancia de axios con configuración de cookies
        const axiosInstance = axios.create({
            baseURL: 'http://localhost:3000',
            withCredentials: true,
            timeout: 10000
        });
        
        log('\n1️⃣ Probando login...');
        const loginResponse = await axiosInstance.post('/api/v1/auth/signin', {
            username: 'admin@local.test',
            password: '123456'
        });
        
        log('📡 Login Status: ' + loginResponse.status);
        log('📡 Login Success: ' + loginResponse.data.success);
        log('🍪 Set-Cookie headers: ' + JSON.stringify(loginResponse.headers['set-cookie']));
        
        if (loginResponse.status === 200) {
            log('✅ Login exitoso');
            
            // Extraer cookies del header Set-Cookie
            const setCookieHeaders = loginResponse.headers['set-cookie'] || [];
            const cookies = {};
            
            setCookieHeaders.forEach(cookieHeader => {
                const [cookiePart] = cookieHeader.split(';');
                const [name, value] = cookiePart.split('=');
                cookies[name] = value;
            });
            
            log('🍪 Cookies extraídas: ' + JSON.stringify(cookies));
            
            // Probar petición autenticada usando las cookies extraídas
            log('\n2️⃣ Probando petición autenticada con cookies...');
            
            const cookieString = Object.entries(cookies)
                .map(([name, value]) => `${name}=${value}`)
                .join('; ');
            
            log('🍪 Cookie string: ' + cookieString);
            
            const authResponse = await axios.get('http://localhost:3000/api/v1/printer-routing/stations', {
                headers: {
                    'Cookie': cookieString,
                    'Content-Type': 'application/json'
                },
                validateStatus: function (status) {
                    return status < 500;
                }
            });
            
            log('📡 Auth Status: ' + authResponse.status);
            log('📡 Auth Response: ' + JSON.stringify(authResponse.data));
            
            if (authResponse.status === 401) {
                log('\n3️⃣ Probando con axios instance (withCredentials)...');
                
                try {
                    const authResponse2 = await axiosInstance.get('/api/v1/printer-routing/stations');
                    log('📡 Auth2 Status: ' + authResponse2.status);
                    log('📡 Auth2 Response: ' + JSON.stringify(authResponse2.data));
                } catch (error) {
                    log('❌ Auth2 Error: ' + (error.response?.status || 'No status') + ' ' + JSON.stringify(error.response?.data || 'No data'));
                }
            }
            
        } else {
            log('❌ Login falló: ' + JSON.stringify(loginResponse.data));
        }
        
        log('\n✅ Diagnóstico completado. Revisa cookie_test_results.txt para ver todos los resultados.');
        
    } catch (error) {
        log('❌ Error: ' + error.message);
        if (error.response) {
            log('📡 Error Status: ' + error.response.status);
            log('📡 Error Data: ' + JSON.stringify(error.response.data));
        }
    }
}

testCookieIssue();