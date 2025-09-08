/**
 * Script de diagnóstico específico para impresoras de red
 * Este script verifica la configuración y conectividad de impresoras de red
 */

const { exec } = require('child_process');
const os = require('os');
const dns = require('dns').promises;
const net = require('net');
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

// Función para verificar si un host está activo (ping)
async function verificarPing(host) {
  try {
    console.log(`Verificando conectividad con ${host}...`);
    const command = process.platform === 'win32' 
      ? `ping -n 3 ${host}` 
      : `ping -c 3 ${host}`;
    
    const result = await execCommand(command);
    
    if (result.success) {
      // Verificar si hay respuestas exitosas
      const output = result.stdout.toLowerCase();
      const exitoso = process.platform === 'win32'
        ? output.includes('recibidos = 3') || output.includes('received = 3')
        : output.includes('3 packets transmitted, 3 received');
      
      return {
        success: exitoso,
        message: exitoso ? 'Conectividad exitosa' : 'Respuesta parcial o nula',
        details: result.stdout
      };
    } else {
      return {
        success: false,
        message: 'Error ejecutando ping',
        error: result.error,
        details: result.stderr
      };
    }
  } catch (error) {
    return {
      success: false,
      message: 'Excepción ejecutando ping',
      error: error.message
    };
  }
}

// Función para verificar si un puerto está abierto
async function verificarPuerto(host, port, timeoutMs = 3000) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let isConnected = false;
    
    // Configurar timeout
    socket.setTimeout(timeoutMs);
    
    socket.on('connect', () => {
      isConnected = true;
      socket.end();
      resolve({
        success: true,
        message: `Puerto ${port} abierto en ${host}`
      });
    });
    
    socket.on('timeout', () => {
      socket.destroy();
      resolve({
        success: false,
        message: `Timeout al conectar al puerto ${port} en ${host}`
      });
    });
    
    socket.on('error', (error) => {
      resolve({
        success: false,
        message: `Error al conectar al puerto ${port} en ${host}`,
        error: error.message
      });
    });
    
    socket.connect(port, host);
  });
}

// Función para resolver nombre de host a IP
async function resolverHost(hostname) {
  try {
    const addresses = await dns.lookup(hostname, { all: true });
    return {
      success: true,
      addresses: addresses.map(a => a.address)
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

// Función para verificar una impresora de red
async function verificarImpresoraRed(printer) {
  console.log(`\n[VERIFICACIÓN] Impresora de red: ${printer.name}`);
  console.log(`- Puerto: ${printer.port || 'desconocido'}`);
  
  // Extraer hostname/IP del puerto
  let host = null;
  if (printer.port) {
    // Patrones comunes de puertos de red
    const ipMatch = printer.port.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/);
    const hostMatch = printer.port.match(/\\\\([^\\]+)/);
    
    if (ipMatch) {
      host = ipMatch[0];
      console.log(`- IP detectada: ${host}`);
    } else if (hostMatch) {
      host = hostMatch[1];
      console.log(`- Hostname detectado: ${host}`);
    }
  }
  
  if (!host) {
    console.log('❌ No se pudo determinar la dirección de la impresora de red.');
    return {
      success: false,
      message: 'No se pudo determinar la dirección de la impresora'
    };
  }
  
  // 1. Resolver hostname a IP si es necesario
  if (!host.match(/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/)) {
    console.log(`Resolviendo hostname ${host}...`);
    const resolución = await resolverHost(host);
    
    if (resolución.success && resolución.addresses.length > 0) {
      console.log(`✅ Hostname resuelto a: ${resolución.addresses.join(', ')}`);
      host = resolución.addresses[0]; // Usar la primera IP
    } else {
      console.log(`❌ No se pudo resolver el hostname: ${resolución.error || 'Sin respuesta DNS'}`);
    }
  }
  
  // 2. Verificar conectividad (ping)
  const pingResult = await verificarPing(host);
  
  if (pingResult.success) {
    console.log(`✅ Ping exitoso a ${host}`);
  } else {
    console.log(`❌ Ping fallido a ${host}: ${pingResult.message}`);
  }
  
  // 3. Verificar puertos comunes de impresoras
  const puertosComunes = [9100, 515, 631, 80, 443];
  console.log('Verificando puertos comunes de impresoras...');
  
  for (const puerto of puertosComunes) {
    const puertoResult = await verificarPuerto(host, puerto);
    
    if (puertoResult.success) {
      console.log(`✅ Puerto ${puerto}: ABIERTO`);
    } else {
      console.log(`❌ Puerto ${puerto}: CERRADO (${puertoResult.message})`);
    }
  }
  
  return {
    name: printer.name,
    host,
    pingSuccess: pingResult.success,
    portsChecked: puertosComunes
  };
}

// Función principal de diagnóstico
async function diagnosticarImpresorasRed() {
  console.log('=== DIAGNÓSTICO DE IMPRESORAS DE RED ===');
  console.log(`Sistema operativo: ${os.platform()} ${os.release()}`);
  console.log(`Hostname: ${os.hostname()}`);
  console.log(`Interfaces de red:`);
  
  // Mostrar interfaces de red
  const interfaces = os.networkInterfaces();
  for (const [name, netInterface] of Object.entries(interfaces)) {
    console.log(`- ${name}:`);
    netInterface.forEach(iface => {
      console.log(`  ${iface.address} (${iface.family}) ${iface.internal ? 'interna' : 'externa'}`);
    });
  }
  
  console.log('-------------------------------------------');
  
  // 1. Detectar todas las impresoras
  console.log('\n1. Detectando todas las impresoras...');
  try {
    const printers = await detectUSBPrinters();
    console.log(`✅ Se detectaron ${printers.length} impresoras en total.`);
    
    // 2. Identificar impresoras de red
    console.log('\n2. Identificando impresoras de red...');
    const networkPrinters = printers.filter(p => p.connectionType === 'network');
    
    if (networkPrinters.length > 0) {
      console.log(`✅ Se identificaron ${networkPrinters.length} impresoras de red:`);
      networkPrinters.forEach((printer, index) => {
        console.log(`  [${index + 1}] ${printer.name} (${printer.port || 'puerto desconocido'})`);
      });
      
      // 3. Verificar cada impresora de red
      console.log('\n3. Verificando conectividad de impresoras de red...');
      
      for (const printer of networkPrinters) {
        await verificarImpresoraRed(printer);
      }
      
    } else {
      console.log('❌ No se detectaron impresoras de red.');
      
      // Verificar si hay impresoras compartidas en Windows
      if (process.platform === 'win32') {
        console.log('\nBuscando impresoras compartidas en Windows...');
        const sharedPrinters = await execCommand('powershell -Command "Get-Printer | Where-Object {$_.Shared -eq $true} | Format-Table Name, DriverName, PortName, Shared -AutoSize"');
        
        if (sharedPrinters.success && sharedPrinters.stdout.trim()) {
          console.log('✅ Impresoras compartidas encontradas:');
          console.log(sharedPrinters.stdout);
        } else {
          console.log('❌ No se encontraron impresoras compartidas.');
        }
      }
    }
    
    // 4. Verificar configuración de red
    console.log('\n4. Verificando configuración de red general...');
    
    // 4.1 Verificar firewall
    if (process.platform === 'win32') {
      console.log('\n4.1. Verificando estado del firewall de Windows...');
      const firewallStatus = await execCommand('powershell -Command "Get-NetFirewallProfile | Format-Table Name, Enabled -AutoSize"');
      
      if (firewallStatus.success) {
        console.log('Estado del firewall:');
        console.log(firewallStatus.stdout);
      } else {
        console.log('❌ No se pudo verificar el estado del firewall.');
      }
    } else {
      console.log('\n4.1. Verificando estado del firewall...');
      const firewallStatus = await execCommand('sudo ufw status');
      
      if (firewallStatus.success) {
        console.log('Estado del firewall:');
        console.log(firewallStatus.stdout);
      } else {
        console.log('❌ No se pudo verificar el estado del firewall.');
      }
    }
    
    // 4.2 Verificar puertos de impresión abiertos
    console.log('\n4.2. Verificando puertos de impresión abiertos...');
    if (process.platform === 'win32') {
      const openPorts = await execCommand('powershell -Command "Get-NetTCPConnection -State Listen | Where-Object {$_.LocalPort -eq 9100 -or $_.LocalPort -eq 515 -or $_.LocalPort -eq 631} | Format-Table LocalAddress, LocalPort, State -AutoSize"');
      
      if (openPorts.success) {
        console.log('Puertos de impresión abiertos:');
        console.log(openPorts.stdout || 'No se encontraron puertos de impresión abiertos.');
      } else {
        console.log('❌ No se pudieron verificar los puertos abiertos.');
      }
    } else {
      const openPorts = await execCommand('sudo netstat -tuln | grep -E "9100|515|631"');
      
      if (openPorts.success) {
        console.log('Puertos de impresión abiertos:');
        console.log(openPorts.stdout || 'No se encontraron puertos de impresión abiertos.');
      } else {
        console.log('❌ No se pudieron verificar los puertos abiertos.');
      }
    }
    
  } catch (error) {
    console.log('❌ Error al detectar impresoras:', error.message);
  }
  
  console.log('\n=== RECOMENDACIONES PARA IMPRESORAS DE RED ===');
  console.log('1. Asegúrese de que la impresora de red esté encendida y conectada a la red.');
  console.log('2. Verifique que la impresora tenga una IP fija asignada.');
  console.log('3. Compruebe que pueda hacer ping a la impresora desde el servidor.');
  console.log('4. Verifique que el puerto 9100 (o el puerto que use la impresora) esté abierto.');
  console.log('5. Si usa un nombre de host, asegúrese de que la resolución DNS funcione correctamente.');
  console.log('6. En Windows, verifique que el servicio "Print Spooler" esté en ejecución.');
  console.log('7. En Linux, asegúrese de que CUPS esté configurado para aceptar conexiones de red.');
  console.log('8. Verifique que no haya reglas de firewall bloqueando la comunicación con la impresora.');
}

// Ejecutar diagnóstico
diagnosticarImpresorasRed().catch(error => {
  console.error('Error ejecutando diagnóstico:', error);
});