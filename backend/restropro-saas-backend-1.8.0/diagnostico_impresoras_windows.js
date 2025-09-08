/**
 * Script de diagnóstico para impresoras en Windows
 * Este script verifica la configuración de impresoras y los permisos necesarios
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

// Función principal de diagnóstico
async function diagnosticarSistemaImpresion() {
  console.log('=== DIAGNÓSTICO DEL SISTEMA DE IMPRESIÓN EN WINDOWS ===');
  console.log(`Sistema operativo: ${os.platform()} ${os.release()}`);
  console.log(`Hostname: ${os.hostname()}`);
  console.log(`Usuario: ${os.userInfo().username}`);
  console.log('-------------------------------------------');
  
  // Verificar si estamos en Windows
  if (os.platform() !== 'win32') {
    console.log('Este script de diagnóstico está diseñado para sistemas Windows.');
    return;
  }
  
  // 1. Verificar impresoras instaladas con PowerShell
  console.log('\n1. Verificando impresoras instaladas con PowerShell...');
  const printersPowershell = await execCommand('powershell -Command "Get-Printer | Format-Table Name, DriverName, PortName, PrinterStatus -AutoSize"');
  if (printersPowershell.success) {
    console.log('✅ Impresoras instaladas (PowerShell):');
    console.log(printersPowershell.stdout);
  } else {
    console.log('❌ No se pudieron obtener las impresoras con PowerShell.');
    console.log(printersPowershell.error || printersPowershell.stderr);
  }
  
  // 2. Verificar puertos de impresora
  console.log('\n2. Verificando puertos de impresora...');
  const printerPorts = await execCommand('powershell -Command "Get-PrinterPort | Format-Table Name, Description, PortMonitor -AutoSize"');
  if (printerPorts.success) {
    console.log('✅ Puertos de impresora:');
    console.log(printerPorts.stdout);
  } else {
    console.log('❌ No se pudieron obtener los puertos de impresora.');
    console.log(printerPorts.error || printerPorts.stderr);
  }
  
  // 3. Verificar impresoras de red
  console.log('\n3. Verificando impresoras de red...');
  const networkPrinters = await execCommand('powershell -Command "Get-Printer | Where-Object {$_.Type -eq \'Network\'} | Format-Table Name, DriverName, PortName -AutoSize"');
  if (networkPrinters.success) {
    console.log('✅ Impresoras de red:');
    console.log(networkPrinters.stdout);
  } else {
    console.log('❌ No se pudieron obtener las impresoras de red.');
    console.log(networkPrinters.error || networkPrinters.stderr);
  }
  
  // 4. Verificar impresoras USB
  console.log('\n4. Verificando impresoras USB...');
  const usbPrinters = await execCommand('powershell -Command "Get-Printer | Where-Object {$_.PortName -like \'USB*\'} | Format-Table Name, DriverName, PortName -AutoSize"');
  if (usbPrinters.success) {
    console.log('✅ Impresoras USB:');
    console.log(usbPrinters.stdout);
  } else {
    console.log('❌ No se pudieron obtener las impresoras USB.');
    console.log(usbPrinters.error || usbPrinters.stderr);
  }
  
  // 5. Verificar impresora predeterminada
  console.log('\n5. Verificando impresora predeterminada...');
  const defaultPrinter = await execCommand('powershell -Command "Get-Printer | Where-Object {$_.Default -eq $true} | Format-Table Name, DriverName, PortName -AutoSize"');
  if (defaultPrinter.success) {
    console.log('✅ Impresora predeterminada:');
    console.log(defaultPrinter.stdout);
  } else {
    console.log('❌ No se pudo obtener la impresora predeterminada.');
    console.log(defaultPrinter.error || defaultPrinter.stderr);
  }
  
  // 6. Verificar trabajos de impresión pendientes
  console.log('\n6. Verificando trabajos de impresión pendientes...');
  const printJobs = await execCommand('powershell -Command "Get-PrintJob | Format-Table PrinterName, ID, DocumentName, JobStatus -AutoSize"');
  if (printJobs.success) {
    console.log('✅ Trabajos de impresión:');
    console.log(printJobs.stdout || 'No hay trabajos de impresión pendientes.');
  } else {
    console.log('❌ No se pudieron obtener los trabajos de impresión.');
    console.log(printJobs.error || printJobs.stderr);
  }
  
  // 7. Verificar detección de impresoras con nuestro servicio
  console.log('\n7. Verificando detección de impresoras con nuestro servicio...');
  try {
    const printers = await detectUSBPrinters();
    console.log('✅ Impresoras detectadas por nuestro servicio:');
    console.log(JSON.stringify(printers, null, 2));
    
    // Clasificar por tipo
    const printersByType = {
      usb: printers.filter(p => p.connectionType === 'usb'),
      network: printers.filter(p => p.connectionType === 'network'),
      local: printers.filter(p => p.connectionType === 'local'),
      virtual: printers.filter(p => p.isVirtual)
    };
    
    console.log('\nResumen de impresoras detectadas:');
    console.log(`- Total: ${printers.length}`);
    console.log(`- USB: ${printersByType.usb.length}`);
    console.log(`- Red: ${printersByType.network.length}`);
    console.log(`- Locales: ${printersByType.local.length}`);
    console.log(`- Virtuales: ${printersByType.virtual.length}`);
    
    // Mostrar detalles de cada impresora
    console.log('\nDetalles de impresoras:');
    printers.forEach((printer, index) => {
      console.log(`\n[${index + 1}] ${printer.name}`);
      console.log(`  - Tipo: ${printer.connectionType || 'desconocido'}`);
      console.log(`  - Puerto: ${printer.port || 'desconocido'}`);
      console.log(`  - Estado: ${printer.status || 'desconocido'}`);
      console.log(`  - Virtual: ${printer.isVirtual ? 'Sí' : 'No'}`);
      console.log(`  - POS/Térmica: ${printer.isPOS ? 'Sí' : 'No'}`);
    });
    
    // 8. Prueba de impresión simple para la primera impresora POS o USB
    if (printers.length > 0) {
      console.log('\n8. Intentando realizar una prueba de impresión simple...');
      
      // Buscar una impresora POS primero, luego USB, luego cualquiera
      const posPrinter = printers.find(p => p.isPOS);
      const usbPrinter = printers.find(p => p.connectionType === 'usb');
      const anyPrinter = printers[0];
      
      const targetPrinter = posPrinter || usbPrinter || anyPrinter;
      console.log(`Intentando imprimir en: ${targetPrinter.name} (${targetPrinter.connectionType})`);
      
      // Contenido de prueba
      const testContent = `
        <div style="text-align: center; font-family: 'Courier New', monospace;">
          <h2>PRUEBA DE IMPRESIÓN</h2>
          <p>Fecha: ${new Date().toLocaleString()}</p>
          <p>Impresora: ${targetPrinter.name}</p>
          <p>Tipo: ${targetPrinter.connectionType}</p>
          <hr>
          <p>Si puede ver este texto, la impresión funciona correctamente.</p>
        </div>
      `;
      
      try {
        let result;
        if (targetPrinter.isPOS) {
          console.log('Usando método de impresión POS...');
          result = await printToPOSPrinter(targetPrinter.name, testContent);
        } else {
          console.log('Usando método de impresión estándar...');
          result = await printToUSB(targetPrinter.name, testContent);
        }
        
        if (result.success) {
          console.log('✅ Prueba de impresión enviada correctamente.');
          console.log(`Método utilizado: ${result.method || 'desconocido'}`);
        } else {
          console.log('❌ Error al enviar prueba de impresión.');
          console.log(`Error: ${result.error || 'desconocido'}`);
        }
      } catch (error) {
        console.log('❌ Excepción al intentar imprimir:', error.message);
      }
    } else {
      console.log('\n8. No se encontraron impresoras para realizar prueba de impresión.');
    }
    
  } catch (error) {
    console.log('❌ Error al detectar impresoras con nuestro servicio:', error.message);
  }
  
  console.log('\n=== RECOMENDACIONES ===');
  console.log('1. Asegúrese de que las impresoras estén correctamente instaladas y configuradas en Windows.');
  console.log('2. Verifique que los controladores de las impresoras estén actualizados.');
  console.log('3. Para impresoras de red, asegúrese de que estén accesibles desde la red.');
  console.log('4. Para impresoras USB, verifique que los cables estén correctamente conectados.');
  console.log('5. Intente reiniciar el servicio de cola de impresión de Windows si hay problemas.');
  console.log('   (Ejecute: services.msc y reinicie "Print Spooler")');
}

// Ejecutar diagnóstico
diagnosticarSistemaImpresion().catch(error => {
  console.error('Error ejecutando diagnóstico:', error);
});