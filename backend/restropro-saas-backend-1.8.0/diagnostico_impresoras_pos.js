/**
 * Script de diagnóstico específico para impresoras POS y de red
 * Este script verifica la configuración de impresoras POS y de red
 */

const { exec } = require('child_process');
const os = require('os');
const fs = require('fs').promises;
const path = require('path');
const { detectUSBPrinters, printToUSB, printToPOSPrinter } = require('./src/services/usb_printer.service');

// Función para ejecutar comandos y obtener su salida
function execCommand(command) {
  return new Promise((resolve, reject) => {
    exec(command, (error, stdout, stderr) => {
      if (error) {
        console.error(`Error ejecutando comando: ${command}`);
        console.error(`Mensaje de error: ${error.message}`);
        return resolve({ success: false, error: error.message, stdout, stderr });
      }
      return resolve({ success: true, stdout, stderr });
    });
  });
}

// Función para probar impresión en una impresora específica
async function probarImpresion(printer, isPOS = false) {
  console.log(`\n[PRUEBA] Intentando imprimir en: ${printer.name}`);
  console.log(`- Tipo: ${printer.connectionType || 'desconocido'}`);
  console.log(`- Puerto: ${printer.port || 'desconocido'}`);
  console.log(`- POS/Térmica: ${isPOS ? 'Sí' : 'No'}`);
  
  // Contenido de prueba
  const testContent = `
    <div style="text-align: center; font-family: 'Courier New', monospace;">
      <h2>PRUEBA DE IMPRESIÓN</h2>
      <p>Fecha: ${new Date().toLocaleString()}</p>
      <p>Impresora: ${printer.name}</p>
      <p>Tipo: ${printer.connectionType}</p>
      <hr>
      <p>Si puede ver este texto, la impresión funciona correctamente.</p>
    </div>
  `;
  
  try {
    let result;
    if (isPOS) {
      console.log('Usando método de impresión POS...');
      result = await printToPOSPrinter(printer.name, testContent);
    } else {
      console.log('Usando método de impresión estándar...');
      result = await printToUSB(printer.name, testContent);
    }
    
    if (result.success) {
      console.log('✅ Prueba de impresión enviada correctamente.');
      console.log(`Método utilizado: ${result.method || 'desconocido'}`);
      return { success: true, method: result.method };
    } else {
      console.log('❌ Error al enviar prueba de impresión.');
      console.log(`Error: ${result.error || 'desconocido'}`);
      return { success: false, error: result.error };
    }
  } catch (error) {
    console.log('❌ Excepción al intentar imprimir:', error.message);
    return { success: false, error: error.message };
  }
}

// Función principal de diagnóstico
async function diagnosticarImpresorasPOS() {
  console.log('=== DIAGNÓSTICO DE IMPRESORAS POS Y DE RED ===');
  console.log(`Sistema operativo: ${os.platform()} ${os.release()}`);
  console.log(`Hostname: ${os.hostname()}`);
  console.log(`Usuario: ${os.userInfo().username}`);
  console.log('-------------------------------------------');
  
  // 1. Detectar todas las impresoras
  console.log('\n1. Detectando todas las impresoras...');
  try {
    const printers = await detectUSBPrinters();
    console.log(`✅ Se detectaron ${printers.length} impresoras en total.`);
    
    // 2. Identificar impresoras POS/térmicas
    console.log('\n2. Identificando impresoras POS/térmicas...');
    const posPrinters = printers.filter(p => {
      const name = p.name.toLowerCase();
      return name.includes('pos') || 
             name.includes('thermal') || 
             name.includes('térmica') || 
             name.includes('ticket') || 
             name.includes('recibo') || 
             name.includes('80mm') || 
             name.includes('58mm') ||
             p.isPOS === true;
    });
    
    console.log(`✅ Se identificaron ${posPrinters.length} impresoras POS/térmicas:`);
    posPrinters.forEach((printer, index) => {
      console.log(`  [${index + 1}] ${printer.name} (${printer.connectionType || 'desconocido'})`);
    });
    
    // 3. Identificar impresoras de red
    console.log('\n3. Identificando impresoras de red...');
    const networkPrinters = printers.filter(p => p.connectionType === 'network');
    
    console.log(`✅ Se identificaron ${networkPrinters.length} impresoras de red:`);
    networkPrinters.forEach((printer, index) => {
      console.log(`  [${index + 1}] ${printer.name} (${printer.port || 'puerto desconocido'})`);
    });
    
    // 4. Identificar impresoras USB
    console.log('\n4. Identificando impresoras USB...');
    const usbPrinters = printers.filter(p => p.connectionType === 'usb');
    
    console.log(`✅ Se identificaron ${usbPrinters.length} impresoras USB:`);
    usbPrinters.forEach((printer, index) => {
      console.log(`  [${index + 1}] ${printer.name} (${printer.port || 'puerto desconocido'})`);
    });
    
    // 5. Pruebas de impresión
    console.log('\n5. Realizando pruebas de impresión...');
    
    // 5.1 Probar impresora POS por USB si existe
    const posUsbPrinter = posPrinters.find(p => p.connectionType === 'usb');
    if (posUsbPrinter) {
      console.log('\n5.1. Probando impresora POS por USB:');
      await probarImpresion(posUsbPrinter, true);
    } else {
      console.log('\n5.1. No se encontró ninguna impresora POS por USB.');
    }
    
    // 5.2 Probar impresora POS por red si existe
    const posNetworkPrinter = posPrinters.find(p => p.connectionType === 'network');
    if (posNetworkPrinter) {
      console.log('\n5.2. Probando impresora POS por red:');
      await probarImpresion(posNetworkPrinter, true);
    } else {
      console.log('\n5.2. No se encontró ninguna impresora POS por red.');
    }
    
    // 5.3 Probar impresora de red (no POS) si existe
    const regularNetworkPrinter = networkPrinters.find(p => !posPrinters.includes(p));
    if (regularNetworkPrinter) {
      console.log('\n5.3. Probando impresora de red (no POS):');
      await probarImpresion(regularNetworkPrinter, false);
    } else {
      console.log('\n5.3. No se encontró ninguna impresora de red que no sea POS.');
    }
    
    // 6. Verificar métodos de impresión disponibles según sistema operativo
    console.log('\n6. Verificando métodos de impresión disponibles...');
    if (os.platform() === 'win32') {
      console.log('✅ Métodos de impresión disponibles para Windows:');
      console.log('  - Copia Directa a Puerto (POS)');
      console.log('  - PowerShell Out-Printer (POS y estándar)');
      console.log('  - Print Command (POS y estándar)');
      console.log('  - PowerShell Start-Process (estándar)');
      console.log('  - NET PRINT (estándar)');
    } else {
      console.log('✅ Métodos de impresión disponibles para Linux/Unix:');
      console.log('  - CUPS lp Command (POS y estándar)');
      console.log('  - CUPS lpr Command (POS y estándar)');
      console.log('  - CUPS lp con opciones (estándar)');
      
      // Verificar si CUPS está instalado
      const cupsCheck = await execCommand('which lpstat');
      if (cupsCheck.success) {
        console.log('✅ CUPS parece estar instalado correctamente.');
      } else {
        console.log('❌ CUPS no parece estar instalado o accesible.');
        console.log('   Instale CUPS con: sudo apt-get install cups cups-client cups-bsd');
      }
    }
    
  } catch (error) {
    console.log('❌ Error al detectar impresoras:', error.message);
  }
  
  console.log('\n=== RECOMENDACIONES ESPECÍFICAS PARA IMPRESORAS POS Y DE RED ===');
  console.log('1. Para impresoras POS por USB:');
  console.log('   - Asegúrese de que los controladores estén correctamente instalados.');
  console.log('   - Verifique que el cable USB esté bien conectado.');
  console.log('   - Pruebe diferentes puertos USB si hay problemas.');
  console.log('2. Para impresoras POS por red:');
  console.log('   - Verifique que la impresora tenga una IP fija asignada.');
  console.log('   - Compruebe que la impresora sea accesible desde la red (ping a su IP).');
  console.log('   - Asegúrese de que los puertos necesarios estén abiertos en el firewall.');
  console.log('3. Para Linux:');
  console.log('   - Instale CUPS y configure las impresoras a través de http://localhost:631');
  console.log('   - Añada su usuario a los grupos lpadmin y cups para tener permisos.');
  console.log('   - Verifique que los paquetes cups-client y cups-bsd estén instalados.');
  console.log('4. Para Windows:');
  console.log('   - Asegúrese de que el servicio Print Spooler esté en ejecución.');
  console.log('   - Intente ejecutar la aplicación como administrador.');
  console.log('   - Verifique los permisos de acceso a las impresoras.');
}

// Ejecutar diagnóstico
diagnosticarImpresorasPOS().catch(error => {
  console.error('Error ejecutando diagnóstico:', error);
});