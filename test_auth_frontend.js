// Script para probar autenticación del frontend
const http = require('http');

async function testAuth() {
  try {
    console.log('🔍 Probando endpoint sin autenticación...');
    
    // Primero probar un endpoint público
    const publicResponse = await makeRequest('http://localhost:3002/');
    console.log('✅ Endpoint público funciona:', publicResponse.statusCode);
    
    // Probar endpoint que requiere autenticación
    console.log('🔍 Probando endpoint con autenticación...');
    const authResponse = await makeRequest('http://localhost:3002/api/v1/printer-routing/assignments');
    console.log('✅ Endpoint con autenticación funciona:', authResponse.statusCode);
    
  } catch (error) {
    console.log('❌ Error:', error.message);
    
    if (error.statusCode === 401) {
      console.log('🔐 El endpoint requiere autenticación. Esto es normal.');
      console.log('💡 El problema está en que el frontend no está enviando las credenciales correctas.');
    }
  }
}

function makeRequest(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode >= 400) {
          const error = new Error(`HTTP ${res.statusCode}`);
          error.statusCode = res.statusCode;
          error.data = data;
          reject(error);
        } else {
          resolve({ statusCode: res.statusCode, data });
        }
      });
    });
    
    req.on('error', reject);
  });
}

testAuth();