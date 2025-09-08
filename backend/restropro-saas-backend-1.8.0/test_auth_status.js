const http = require('http');
const querystring = require('querystring');

// Función para hacer login y obtener cookies
function makeLoginRequest() {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      username: 'admin@local.test',
      password: '123456'
    });

    const options = {
      hostname: 'localhost',
      port: 3002,
      path: '/api/v1/auth/signin',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        console.log('🔐 Login Response Status:', res.statusCode);
        console.log('🍪 Set-Cookie Headers:', res.headers['set-cookie']);
        
        try {
          const responseData = JSON.parse(data);
          console.log('📄 Login Response Data:', responseData);
          
          // Extraer cookies del header
          const cookies = res.headers['set-cookie'] || [];
          resolve({ cookies, responseData, statusCode: res.statusCode });
        } catch (error) {
          console.error('❌ Error parsing login response:', error);
          reject(error);
        }
      });
    });

    req.on('error', (error) => {
      console.error('❌ Login request error:', error);
      reject(error);
    });

    req.write(postData);
    req.end();
  });
}

// Función para probar endpoint con cookies
function testEndpointWithCookies(cookies, endpoint) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3002,
      path: endpoint,
      method: 'GET',
      headers: {
        'Cookie': cookies.join('; ')
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        console.log(`\n🧪 Testing ${endpoint}:`);
        console.log('📊 Status Code:', res.statusCode);
        console.log('📄 Response:', data.substring(0, 200) + (data.length > 200 ? '...' : ''));
        resolve({ statusCode: res.statusCode, data });
      });
    });

    req.on('error', (error) => {
      console.error(`❌ Error testing ${endpoint}:`, error);
      reject(error);
    });

    req.end();
  });
}

async function testAuthentication() {
  try {
    console.log('🚀 Iniciando prueba de autenticación...');
    
    // 1. Hacer login
    const loginResult = await makeLoginRequest();
    
    if (loginResult.statusCode !== 200) {
      console.error('❌ Login falló con código:', loginResult.statusCode);
      return;
    }
    
    console.log('✅ Login exitoso');
    
    // 2. Probar endpoints que están fallando
    const endpoints = [
      '/api/v1/printer-sync/auto-sync/status?lang=es',
      '/api/v1/usb-printer/detect/windows',
      '/api/v1/printer-routing/assignments?tenant_id=16'
    ];
    
    for (const endpoint of endpoints) {
      await testEndpointWithCookies(loginResult.cookies, endpoint);
    }
    
  } catch (error) {
    console.error('❌ Error en prueba de autenticación:', error);
  }
}

testAuthentication();