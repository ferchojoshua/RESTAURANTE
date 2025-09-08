/**
 * Script de diagnóstico para impresoras compartidas en Windows
 * Este script verifica la configuración y conectividad de impresoras compartidas en la red
 */

const { exec } = require('child_process');
const os = require('os');
const fs = require('fs').promises;
const path = require('path');
const { detectUSBPrinters } = require('./src/services/usb_printer.service');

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

// Función para verificar impresoras compartidas en Windows
async function verificarImpresorasCompartidas() {
  if (process.platform !== 'win32') {
    console.log('Este script está diseñado para ejecutarse en Windows.');
    return [];
  }
  
  console.log('\nVerificando impresoras compartidas en la red...');
  
  try {
    // Obtener impresoras compartidas en el sistema
    const result = await execCommand('powershell -Command "Get-Printer | Where-Object {$_.Shared -eq $true} | Select-Object Name, DriverName, PortName, Shared | ConvertTo-Json"');
    
    if (!result.success) {
      console.log('❌ Error al obtener impresoras compartidas:', result.error);
      return [];
    }
    
    let sharedPrinters = [];
    try {
      // Intentar parsear la salida como JSON
      const output = result.stdout.trim();
      if (output) {
        sharedPrinters = JSON.parse(output);
        // Asegurarse de que sea un array
        if (!Array.isArray(sharedPrinters)) {
          sharedPrinters = [sharedPrinters];
        }
      }
    } catch (error) {
      console.log('❌ Error al parsear la salida JSON:', error.message);
      console.log('Salida original:', result.stdout);
      return [];
    }
    
    if (sharedPrinters.length === 0) {
      console.log('❌ No se encontraron impresoras compartidas en este sistema.');
    } else {
      console.log(`✅ Se encontraron ${sharedPrinters.length} impresoras compartidas:`);
      sharedPrinters.forEach((printer, index) => {
        console.log(`  [${index + 1}] ${printer.Name} (Puerto: ${printer.PortName})`);
      });
    }
    
    return sharedPrinters;
  } catch (error) {
    console.log('❌ Error al verificar impresoras compartidas:', error.message);
    return [];
  }
}

// Función para buscar impresoras compartidas en la red
async function buscarImpresorasEnRed() {
  if (process.platform !== 'win32') {
    console.log('Este script está diseñado para ejecutarse en Windows.');
    return [];
  }
  
  console.log('\nBuscando impresoras compartidas en la red...');
  
  try {
    // Listar recursos compartidos en la red
    const result = await execCommand('powershell -Command "Get-PSDrive -PSProvider FileSystem | Where-Object {$_.DisplayRoot -like \"\\\\\\\\\\\\\\\*\"} | Select-Object Name, Root, DisplayRoot | ConvertTo-Json"');
    
    if (!result.success) {
      console.log('❌ Error al buscar recursos compartidos:', result.error);
      return [];
    }
    
    let networkShares = [];
    try {
      // Intentar parsear la salida como JSON
      const output = result.stdout.trim();
      if (output) {
        networkShares = JSON.parse(output);
        // Asegurarse de que sea un array
        if (!Array.isArray(networkShares)) {
          networkShares = [networkShares];
        }
      }
    } catch (error) {
      console.log('❌ Error al parsear la salida JSON:', error.message);
      console.log('Salida original:', result.stdout);
      return [];
    }
    
    if (networkShares.length === 0) {
      console.log('❌ No se encontraron recursos compartidos en la red.');
      
      // Intentar con otro método
      console.log('Intentando con método alternativo...');
      const netViewResult = await execCommand('net view');
      
      if (netViewResult.success && netViewResult.stdout.trim()) {
        console.log('Recursos compartidos encontrados con net view:');
        console.log(netViewResult.stdout);
      } else {
        console.log('❌ No se encontraron recursos compartidos con net view.');
      }
      
      return [];
    }
    
    console.log(`✅ Se encontraron ${networkShares.length} recursos compartidos en la red:`);
    networkShares.forEach((share, index) => {
      console.log(`  [${index + 1}] ${share.Name}: ${share.DisplayRoot}`);
    });
    
    // Buscar impresoras en cada recurso compartido
    console.log('\nBuscando impresoras en recursos compartidos...');
    const networkPrinters = [];
    
    for (const share of networkShares) {
      if (!share.DisplayRoot) continue;
      
      const host = share.DisplayRoot.match(/\\\\([^\\]+)/);
      if (!host) continue;
      
      const hostName = host[1];
      console.log(`Buscando impresoras en ${hostName}...`);
      
      const printerShareResult = await execCommand(`powershell -Command "Get-Printer | Where-Object {$_.ComputerName -like '*${hostName}*'} | Select-Object Name, ComputerName, PortName | ConvertTo-Json"`);
      
      if (printerShareResult.success && printerShareResult.stdout.trim()) {
        try {
          let hostPrinters = JSON.parse(printerShareResult.stdout.trim());
          if (!Array.isArray(hostPrinters)) {
            hostPrinters = [hostPrinters];
          }
          
          if (hostPrinters.length > 0) {
            console.log(`  ✅ Se encontraron ${hostPrinters.length} impresoras en ${hostName}:`);
            hostPrinters.forEach(printer => {
              console.log(`    - ${printer.Name} (${printer.ComputerName})`);
              networkPrinters.push(printer);
            });
          } else {
            console.log(`  ❌ No se encontraron impresoras en ${hostName}.`);
          }
        } catch (error) {
          console.log(`  ❌ Error al parsear impresoras de ${hostName}:`, error.message);
        }
      } else {
        console.log(`  ❌ No se pudieron obtener impresoras de ${hostName}.`);
      }
    }
    
    return networkPrinters;
  } catch (error) {
    console.log('❌ Error al buscar impresoras en la red:', error.message);
    return [];
  }
}

// Función para verificar si una impresora compartida está disponible
async function verificarDisponibilidadImpresora(printerName, computerName) {
  console.log(`\n[VERIFICACIÓN] Impresora compartida: ${printerName}`);
  console.log(`- Equipo: ${computerName || 'desconocido'}`);
  
  if (!computerName) {
    console.log('❌ No se pudo determinar el equipo de la impresora compartida.');
    return {
      success: false,
      message: 'No se pudo determinar el equipo de la impresora'
    };
  }
  
  // Extraer nombre del host
  let hostName = computerName;
  if (hostName.startsWith('\\\\')) {
    hostName = hostName.substring(2);
  }
  
  // 1. Verificar si el host está disponible
  console.log(`Verificando disponibilidad de ${hostName}...`);
  const pingCommand = `ping -n 3 ${hostName}`;
  const pingResult = await execCommand(pingCommand);
  
  if (pingResult.success && pingResult.stdout.includes('recibidos = 3')) {
    console.log(`✅ Host ${hostName} está disponible.`);
  } else {
    console.log(`❌ Host ${hostName} no responde o responde parcialmente.`);
    console.log('Detalles:', pingResult.stdout);
  }
  
  // 2. Verificar si el servicio de impresión está activo en el host
  console.log(`Verificando servicio de impresión en ${hostName}...`);
  const spoolerCommand = `powershell -Command "Invoke-Command -ComputerName ${hostName} -ScriptBlock {Get-Service Spooler} -ErrorAction SilentlyContinue | Select-Object Status | ConvertTo-Json"`;
  const spoolerResult = await execCommand(spoolerCommand);
  
  if (spoolerResult.success && spoolerResult.stdout.trim()) {
    try {
      const spoolerStatus = JSON.parse(spoolerResult.stdout.trim());
      if (spoolerStatus.Status === 'Running') {
        console.log(`✅ Servicio de impresión activo en ${hostName}.`);
      } else {
        console.log(`❌ Servicio de impresión inactivo en ${hostName}: ${spoolerStatus.Status}.`);
      }
    } catch (error) {
      console.log(`❌ No se pudo verificar el servicio de impresión en ${hostName}.`);
    }
  } else {
    console.log(`❌ No se pudo verificar el servicio de impresión en ${hostName}.`);
    console.log('Es posible que no tenga permisos para ejecutar comandos remotos.');
  }
  
  // 3. Verificar si la impresora está disponible
  console.log(`Verificando disponibilidad de la impresora ${printerName}...`);
  const printerStatusCommand = `powershell -Command "Get-Printer -Name '${printerName}' | Select-Object Name, PrinterStatus | ConvertTo-Json"`;
  const printerStatusResult = await execCommand(printerStatusCommand);
  
  if (printerStatusResult.success && printerStatusResult.stdout.trim()) {
    try {
      const printerStatus = JSON.parse(printerStatusResult.stdout.trim());
      console.log(`✅ Estado de la impresora: ${printerStatus.PrinterStatus}`);
      
      // 0 = Normal, 1 = Paused, 2 = Error, 3 = Pending Deletion, 4 = Paper Jam, 5 = Out of Paper, 6 = Manual Feed Required, 7 = Paper Problem, 8 = Offline, 9 = IO Active, 10 = Busy, 11 = Printing, 12 = Output Bin Full, 13 = Not Available, 14 = Waiting, 15 = Processing, 16 = Initialization, 17 = Warming Up, 18 = Toner Low, 19 = No Toner, 20 = Page Punt, 21 = User Intervention Required, 22 = Out of Memory, 23 = Door Open, 24 = Server Unknown, 25 = Power Save
      const statusMap = {
        0: 'Normal',
        1: 'Pausada',
        2: 'Error',
        8: 'Fuera de línea',
        11: 'Imprimiendo',
        13: 'No disponible'
      };
      
      const statusText = statusMap[printerStatus.PrinterStatus] || `Desconocido (${printerStatus.PrinterStatus})`;
      console.log(`Estado: ${statusText}`);
      
      if (printerStatus.PrinterStatus === 0) {
        console.log('✅ La impresora está lista para imprimir.');
      } else if (printerStatus.PrinterStatus === 11) {
        console.log('✅ La impresora está imprimiendo actualmente.');
      } else {
        console.log(`❌ La impresora no está lista: ${statusText}.`);
      }
    } catch (error) {
      console.log('❌ Error al parsear el estado de la impresora:', error.message);
    }
  } else {
    console.log('❌ No se pudo obtener el estado de la impresora.');
  }
  
  return {
    name: printerName,
    host: hostName,
    available: pingResult.success && pingResult.stdout.includes('recibidos = 3')
  };
}

// Función para intentar imprimir en una impresora compartida
async function probarImpresion(printerName) {
  console.log(`\n[PRUEBA] Intentando imprimir en ${printerName}...`);
  
  // Crear un archivo de texto simple para imprimir
  const tempFile = path.join(os.tmpdir(), 'test_print_shared.txt');
  const testContent = `Prueba de impresión en impresora compartida\nImpresora: ${printerName}\nFecha: ${new Date().toLocaleString()}\n\nSi puede ver este texto, la impresión fue exitosa.\n`;
  
  try {
    await fs.writeFile(tempFile, testContent);
    console.log(`✅ Archivo de prueba creado: ${tempFile}`);
    
    // Intentar imprimir usando el comando de Windows
    const printCommand = `powershell -Command "Get-Content '${tempFile}' | Out-Printer -Name '${printerName}'"`;
    console.log(`Ejecutando: ${printCommand}`);
    
    const printResult = await execCommand(printCommand);
    
    if (printResult.success) {
      console.log('✅ Comando de impresión ejecutado correctamente.');
      console.log('Verifique si el documento se imprimió correctamente.');
    } else {
      console.log('❌ Error al ejecutar el comando de impresión:');
      console.log(printResult.error);
      
      // Intentar con método alternativo
      console.log('\nIntentando método alternativo de impresión...');
      const altPrintCommand = `print /D:"${printerName}" "${tempFile}"`;
      console.log(`Ejecutando: ${altPrintCommand}`);
      
      const altPrintResult = await execCommand(altPrintCommand);
      
      if (altPrintResult.success) {
        console.log('✅ Comando alternativo de impresión ejecutado correctamente.');
        console.log('Verifique si el documento se imprimió correctamente.');
      } else {
        console.log('❌ Error al ejecutar el comando alternativo de impresión:');
        console.log(altPrintResult.error);
      }
    }
    
    // Limpiar el archivo temporal
    await fs.unlink(tempFile);
    
  } catch (error) {
    console.log('❌ Error durante la prueba de impresión:', error.message);
  }
}

// Función principal de diagnóstico
async function diagnosticarImpresorasCompartidas() {
  console.log('=== DIAGNÓSTICO DE IMPRESORAS COMPARTIDAS ===');
  console.log(`Sistema operativo: ${os.platform()} ${os.release()}`);
  console.log(`Hostname: ${os.hostname()}`);
  
  if (process.platform !== 'win32') {
    console.log('\n❌ Este script está diseñado para ejecutarse en Windows.');
    console.log('Para sistemas Linux/Unix, utilice el script de diagnóstico CUPS.');
    return;
  }
  
  // 1. Verificar servicio de impresión local
  console.log('\n1. Verificando servicio de impresión local...');
  const spoolerResult = await execCommand('powershell -Command "Get-Service Spooler | Select-Object Name, Status, StartType | ConvertTo-Json"');
  
  if (spoolerResult.success && spoolerResult.stdout.trim()) {
    try {
      const spoolerStatus = JSON.parse(spoolerResult.stdout.trim());
      console.log(`Servicio: ${spoolerStatus.Name}`);
      console.log(`Estado: ${spoolerStatus.Status}`);
      console.log(`Tipo de inicio: ${spoolerStatus.StartType}`);
      
      if (spoolerStatus.Status === 'Running') {
        console.log('✅ El servicio de impresión está activo.');
      } else {
        console.log('❌ El servicio de impresión no está activo.');
        console.log('Intente iniciarlo con: net start Spooler');
      }
    } catch (error) {
      console.log('❌ Error al parsear el estado del servicio:', error.message);
    }
  } else {
    console.log('❌ No se pudo verificar el servicio de impresión.');
  }
  
  // 2. Verificar impresoras compartidas localmente
  console.log('\n2. Verificando impresoras compartidas localmente...');
  const sharedPrinters = await verificarImpresorasCompartidas();
  
  // 3. Buscar impresoras compartidas en la red
  console.log('\n3. Buscando impresoras compartidas en la red...');
  const networkPrinters = await buscarImpresorasEnRed();
  
  // 4. Detectar todas las impresoras con el servicio
  console.log('\n4. Detectando todas las impresoras con el servicio...');
  try {
    const allPrinters = await detectUSBPrinters();
    console.log(`✅ Se detectaron ${allPrinters.length} impresoras en total.`);
    
    // Filtrar impresoras de red
    const detectedNetworkPrinters = allPrinters.filter(p => p.connectionType === 'network');
    
    if (detectedNetworkPrinters.length > 0) {
      console.log(`✅ Se identificaron ${detectedNetworkPrinters.length} impresoras de red:`);
      detectedNetworkPrinters.forEach((printer, index) => {
        console.log(`  [${index + 1}] ${printer.name} (${printer.port || 'puerto desconocido'})`);
      });
      
      // 5. Verificar disponibilidad de impresoras de red detectadas
      console.log('\n5. Verificando disponibilidad de impresoras de red detectadas...');
      
      for (const printer of detectedNetworkPrinters) {
        // Extraer el nombre del equipo del puerto
        let computerName = null;
        if (printer.port) {
          const match = printer.port.match(/\\\\([^\\]+)/);
          if (match) {
            computerName = match[0]; // Incluye las barras invertidas
          }
        }
        
        await verificarDisponibilidadImpresora(printer.name, computerName);
      }
      
      // 6. Probar impresión en la primera impresora de red detectada
      if (detectedNetworkPrinters.length > 0) {
        console.log('\n6. Probando impresión en impresora de red...');
        await probarImpresion(detectedNetworkPrinters[0].name);
      }
    } else {
      console.log('❌ No se detectaron impresoras de red con el servicio.');
    }
    
  } catch (error) {
    console.log('❌ Error al detectar impresoras:', error.message);
  }
  
  console.log('\n=== RECOMENDACIONES PARA IMPRESORAS COMPARTIDAS ===');
  console.log('1. Asegúrese de que el servicio "Print Spooler" esté en ejecución tanto en el cliente como en el servidor.');
  console.log('2. Verifique que ambos equipos estén en el mismo grupo de trabajo o dominio.');
  console.log('3. Compruebe que las credenciales de red sean correctas.');
  console.log('4. Verifique que los firewalls permitan la comunicación entre los equipos (puertos 139 y 445).');
  console.log('5. Intente acceder a la impresora usando la ruta UNC completa (\\\\servidor\\impresora).');
  console.log('6. Asegúrese de tener instalados los controladores correctos para la impresora.');
  console.log('7. Verifique los permisos de la impresora compartida.');
  console.log('8. Reinicie el servicio de impresión si es necesario: net stop Spooler && net start Spooler');
}

// Ejecutar diagnóstico
diagnosticarImpresorasCompartidas().catch(error => {
  console.error('Error ejecutando diagnóstico:', error);
});