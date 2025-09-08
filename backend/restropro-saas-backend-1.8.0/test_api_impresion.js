/**
 * Script para probar los endpoints de impresión de la API
 * Este script prueba los endpoints /api/usb-printer/print y /api/usb-printer/test-print
 */

const fetch = require('node-fetch');
const { detectUSBPrinters } = require('./src/services/usb_printer.service');

// Configuración
const CONFIG = {
  API_URL: 'https://apilimonysal.yeradsystems.com', // Cambiar a la URL de tu API
  TEST_CONTENT: `
    <div style="text-align: center; font-family: 'Courier New', monospace;">
      <h2>PRUEBA DE IMPRESIÓN API</h2>
      <p>Fecha: ${new Date().toLocaleString()}</p>
      <hr>
      <p>Si puede ver este texto, la impresión desde la API funciona correctamente.</p>
    </div>
  `
};

// Función para probar el endpoint de impresión
async function probarEndpointImpresion(endpoint, printerName, content) {
  try {
    console.log(`\n[PRUEBA] Probando endpoint: ${endpoint}`);
    console.log(`- Impresora: ${printerName || 'Autodetectar'}`);
    
    const response = await fetch(`${CONFIG.API_URL}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        printerName,
        content,
        options: {
          autoSelect: !printerName,
          fontSize: 'normal'
        }
      })
    });
    
    const responseText = await response.text();
    let responseData;
    try {
      responseData = JSON.parse(responseText);
    } catch (e) {
      responseData = { raw: responseText };
    }
    
    if (response.ok) {
      console.log('✅ Respuesta exitosa del servidor:');
      console.log(JSON.stringify(responseData, null, 2));
      return { success: true, data: responseData };
    } else {
      console.log(`❌ Error del servidor: ${response.status} ${response.statusText}`);
      console.log('Respuesta del servidor:');
      console.log(JSON.stringify(responseData, null, 2));
      return { success: false, status: response.status, data: responseData };
    }
  } catch (error) {
    console.log(`❌ Error de conexión: ${error.message}`);
    return { success: false, error: error.message };
  }
}

// Función principal
async function probarAPIImpresion() {
  console.log('=== PRUEBA DE ENDPOINTS DE IMPRESIÓN ===');
  console.log(`URL de la API: ${CONFIG.API_URL}`);
  console.log('-------------------------------------------');
  
  // 1. Detectar impresoras disponibles
  console.log('\n1. Detectando impresoras disponibles...');
  try {
    const printers = await detectUSBPrinters();
    console.log(`✅ Se detectaron ${printers.length} impresoras:`);
    printers.forEach((printer, index) => {
      console.log(`  [${index + 1}] ${printer.name} (${printer.connectionType || 'desconocido'})`);
    });
    
    // 2. Probar endpoint de detección
    console.log('\n2. Probando endpoint de detección de impresoras...');
    try {
      const response = await fetch(`${CONFIG.API_URL}/api/usb-printer/test-detect`);
      const data = await response.json();
      
      if (response.ok) {
        console.log('✅ Endpoint de detección funcionando correctamente.');
        console.log(`Impresoras detectadas por la API: ${data.printers?.length || 0}`);
      } else {
        console.log('❌ Error en endpoint de detección:', data.message || 'Error desconocido');
      }
    } catch (error) {
      console.log('❌ Error al probar endpoint de detección:', error.message);
    }
    
    // 3. Probar endpoint de impresión de prueba
    console.log('\n3. Probando endpoint de impresión de prueba...');
    
    // 3.1 Probar con impresora POS por USB si existe
    const posUsbPrinter = printers.find(p => {
      const name = p.name.toLowerCase();
      return (name.includes('pos') || name.includes('thermal') || p.isPOS) && p.connectionType === 'usb';
    });
    
    if (posUsbPrinter) {
      console.log('\n3.1. Probando con impresora POS por USB:');
      await probarEndpointImpresion(
        '/api/usb-printer/test-print',
        posUsbPrinter.name,
        CONFIG.TEST_CONTENT
      );
    } else {
      console.log('\n3.1. No se encontró ninguna impresora POS por USB.');
    }
    
    // 3.2 Probar con impresora de red si existe
    const networkPrinter = printers.find(p => p.connectionType === 'network');
    
    if (networkPrinter) {
      console.log('\n3.2. Probando con impresora de red:');
      await probarEndpointImpresion(
        '/api/usb-printer/test-print',
        networkPrinter.name,
        CONFIG.TEST_CONTENT
      );
    } else {
      console.log('\n3.2. No se encontró ninguna impresora de red.');
    }
    
    // 3.3 Probar con autodetección (sin especificar impresora)
    console.log('\n3.3. Probando con autodetección de impresora:');
    await probarEndpointImpresion(
      '/api/usb-printer/test-print',
      null,
      CONFIG.TEST_CONTENT
    );
    
    // 4. Probar endpoint de impresión regular
    console.log('\n4. Probando endpoint de impresión regular...');
    
    // 4.1 Probar con impresora POS por USB si existe
    if (posUsbPrinter) {
      console.log('\n4.1. Probando con impresora POS por USB:');
      await probarEndpointImpresion(
        '/api/usb-printer/print',
        posUsbPrinter.name,
        CONFIG.TEST_CONTENT
      );
    } else {
      console.log('\n4.1. No se encontró ninguna impresora POS por USB.');
    }
    
    // 4.2 Probar con impresora de red si existe
    if (networkPrinter) {
      console.log('\n4.2. Probando con impresora de red:');
      await probarEndpointImpresion(
        '/api/usb-printer/print',
        networkPrinter.name,
        CONFIG.TEST_CONTENT
      );
    } else {
      console.log('\n4.2. No se encontró ninguna impresora de red.');
    }
    
    // 4.3 Probar con autodetección (sin especificar impresora)
    console.log('\n4.3. Probando con autodetección de impresora:');
    await probarEndpointImpresion(
      '/api/usb-printer/print',
      null,
      CONFIG.TEST_CONTENT
    );
    
  } catch (error) {
    console.log('❌ Error al detectar impresoras:', error.message);
  }
  
  console.log('\n=== RECOMENDACIONES PARA SOLUCIONAR PROBLEMAS DE API ===');
  console.log('1. Verifique que el servidor esté en ejecución y accesible.');
  console.log('2. Revise los logs del servidor para ver errores específicos.');
  console.log('3. Si hay errores HTTP 500, verifique:');
  console.log('   - Permisos de acceso a las impresoras');
  console.log('   - Instalación correcta de controladores');
  console.log('   - Configuración de CUPS en Linux');
  console.log('   - Errores en la consola del servidor');
  console.log('4. Para problemas de red:');
  console.log('   - Verifique que las impresoras de red sean accesibles');
  console.log('   - Compruebe la configuración de firewall');
  console.log('5. Para problemas de autenticación:');
  console.log('   - Verifique que esté usando el endpoint de prueba correcto');
  console.log('   - Los endpoints regulares requieren autenticación');
}

// Ejecutar pruebas
probarAPIImpresion().catch(error => {
  console.error('Error ejecutando pruebas de API:', error);
});