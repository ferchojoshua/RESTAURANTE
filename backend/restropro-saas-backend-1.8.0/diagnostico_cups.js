/**
 * Script de diagnóstico para CUPS y sistema de impresión
 * Este script verifica la configuración de CUPS y los permisos necesarios
 */

const { exec } = require('child_process');
const os = require('os');
const fs = require('fs').promises;
const path = require('path');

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
  console.log('=== DIAGNÓSTICO DEL SISTEMA DE IMPRESIÓN ===');
  console.log(`Sistema operativo: ${os.platform()} ${os.release()}`);
  console.log(`Hostname: ${os.hostname()}`);
  console.log(`Usuario: ${os.userInfo().username}`);
  console.log('-------------------------------------------');
  
  // Verificar si estamos en Linux
  if (os.platform() !== 'linux') {
    console.log('Este script de diagnóstico está diseñado para sistemas Linux.');
    return;
  }
  
  // 1. Verificar si CUPS está instalado
  console.log('\n1. Verificando instalación de CUPS...');
  const cupsStatus = await execCommand('systemctl status cups');
  if (cupsStatus.success) {
    console.log('✅ CUPS parece estar instalado.');
    console.log(cupsStatus.stdout.split('\n').slice(0, 5).join('\n'));
  } else {
    console.log('❌ CUPS no parece estar instalado o no se puede acceder a su estado.');
    console.log('Intente instalar CUPS con: sudo apt-get install cups');
  }
  
  // 2. Verificar si el servicio CUPS está activo
  console.log('\n2. Verificando si el servicio CUPS está activo...');
  const cupsActive = await execCommand('systemctl is-active cups');
  if (cupsActive.stdout.trim() === 'active') {
    console.log('✅ El servicio CUPS está activo.');
  } else {
    console.log('❌ El servicio CUPS no está activo.');
    console.log('Intente iniciar CUPS con: sudo systemctl start cups');
  }
  
  // 3. Verificar impresoras configuradas
  console.log('\n3. Verificando impresoras configuradas...');
  const lpstatP = await execCommand('lpstat -p');
  if (lpstatP.success && lpstatP.stdout.trim()) {
    console.log('✅ Impresoras configuradas encontradas:');
    console.log(lpstatP.stdout);
  } else {
    console.log('❌ No se encontraron impresoras configuradas en CUPS.');
    console.log('Configure una impresora usando la interfaz web de CUPS: http://localhost:631');
  }
  
  // 4. Verificar impresora predeterminada
  console.log('\n4. Verificando impresora predeterminada...');
  const lpstatD = await execCommand('lpstat -d');
  if (lpstatD.success && !lpstatD.stdout.includes('no default destination')) {
    console.log('✅ Impresora predeterminada configurada:');
    console.log(lpstatD.stdout);
  } else {
    console.log('❌ No hay impresora predeterminada configurada.');
    console.log('Configure una impresora predeterminada con: sudo lpadmin -d nombre_impresora');
  }
  
  // 5. Verificar permisos del usuario
  console.log('\n5. Verificando permisos del usuario...');
  const username = os.userInfo().username;
  const lpadminGroup = await execCommand('getent group lpadmin');
  if (lpadminGroup.success && lpadminGroup.stdout.includes(username)) {
    console.log('✅ El usuario actual está en el grupo lpadmin.');
  } else {
    console.log('❌ El usuario actual NO está en el grupo lpadmin.');
    console.log(`Añada el usuario al grupo con: sudo usermod -a -G lpadmin ${username}`);
  }
  
  // 6. Verificar acceso a dispositivos USB
  console.log('\n6. Verificando acceso a dispositivos USB...');
  const lsusb = await execCommand('lsusb');
  if (lsusb.success) {
    console.log('✅ Dispositivos USB detectados:');
    console.log(lsusb.stdout);
  } else {
    console.log('❌ No se pudieron detectar dispositivos USB.');
  }
  
  // 7. Verificar si se puede ejecutar comandos de impresión
  console.log('\n7. Verificando si se pueden ejecutar comandos de impresión...');
  const lpTest = await execCommand('which lp && which lpr');
  if (lpTest.success) {
    console.log('✅ Comandos de impresión disponibles:');
    console.log(lpTest.stdout);
  } else {
    console.log('❌ No se encontraron los comandos de impresión lp/lpr.');
    console.log('Asegúrese de que los paquetes cups-client y cups-bsd estén instalados.');
  }
  
  // 8. Verificar logs de CUPS para errores
  console.log('\n8. Verificando logs de CUPS para errores recientes...');
  const cupsLogs = await execCommand('grep -i error /var/log/cups/error_log | tail -n 10');
  if (cupsLogs.success) {
    if (cupsLogs.stdout.trim()) {
      console.log('⚠️ Errores recientes en los logs de CUPS:');
      console.log(cupsLogs.stdout);
    } else {
      console.log('✅ No se encontraron errores recientes en los logs de CUPS.');
    }
  } else {
    console.log('❌ No se pudo acceder a los logs de CUPS.');
    console.log('Verifique los permisos o ejecute este script como root.');
  }
  
  // 9. Prueba de impresión simple
  console.log('\n9. Intentando realizar una prueba de impresión simple...');
  // Crear archivo temporal para prueba
  const testFile = path.join(os.tmpdir(), 'cups_test.txt');
  try {
    await fs.writeFile(testFile, 'Prueba de impresión desde Node.js\n');
    const lpTest = await execCommand(`lp -d "$(lpstat -d | awk '{print $4}')" ${testFile}`);
    if (lpTest.success) {
      console.log('✅ Prueba de impresión enviada correctamente.');
      console.log(lpTest.stdout);
    } else {
      console.log('❌ Error al enviar prueba de impresión.');
      console.log(lpTest.stderr || lpTest.error);
    }
  } catch (error) {
    console.log('❌ Error al crear archivo de prueba:', error.message);
  } finally {
    try {
      await fs.unlink(testFile);
    } catch (e) {}
  }
  
  console.log('\n=== RECOMENDACIONES ===');
  console.log('1. Asegúrese de que CUPS esté instalado y funcionando correctamente.');
  console.log('2. Configure al menos una impresora en CUPS usando la interfaz web: http://localhost:631');
  console.log('3. Añada su usuario al grupo lpadmin para tener permisos de administración de impresoras.');
  console.log('4. Verifique que los comandos lp y lpr estén disponibles y funcionando.');
  console.log('5. Revise los logs de CUPS en /var/log/cups/ para más detalles sobre errores.');
  console.log('\nEste diagnóstico debe ejecutarse en el servidor Linux donde está ocurriendo el error.');
}

// Ejecutar diagnóstico
diagnosticarSistemaImpresion().catch(error => {
  console.error('Error ejecutando diagnóstico:', error);
});