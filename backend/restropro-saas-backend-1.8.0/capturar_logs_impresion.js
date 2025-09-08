/**
 * Script para capturar y analizar logs relacionados con impresión
 * Este script monitorea los logs del servidor y captura errores específicos de impresión
 */

const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');

// Configuración
const CONFIG = {
  // Rutas de logs a monitorear
  LOG_PATHS: [
    './logs', // Logs de la aplicación
    './AgentImpresion/logs', // Logs del agente de impresión
  ],
  // Palabras clave para filtrar
  KEYWORDS: [
    'impresora', 'printer', 'print', 'error', 'cups', 'lp', 'lpr',
    'usb-printer', 'printToUSB', 'printToPOSPrinter', 'detectUSBPrinters'
  ],
  // Archivo de salida para el análisis
  OUTPUT_FILE: './analisis_errores_impresion.log'
};

// Función para ejecutar comandos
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

// Función para buscar archivos de log
async function buscarArchivosLog(dirPath) {
  try {
    const files = await fs.readdir(dirPath);
    const logFiles = [];
    
    for (const file of files) {
      const filePath = path.join(dirPath, file);
      const stats = await fs.stat(filePath);
      
      if (stats.isDirectory()) {
        // Buscar recursivamente en subdirectorios
        const subDirLogs = await buscarArchivosLog(filePath);
        logFiles.push(...subDirLogs);
      } else if (file.endsWith('.log') || file.includes('error') || file.includes('print')) {
        logFiles.push(filePath);
      }
    }
    
    return logFiles;
  } catch (error) {
    console.error(`Error buscando logs en ${dirPath}:`, error.message);
    return [];
  }
}

// Función para analizar un archivo de log
async function analizarArchivoLog(filePath) {
  try {
    console.log(`Analizando: ${filePath}`);
    const content = await fs.readFile(filePath, 'utf8');
    const lines = content.split('\n');
    const relevantLines = [];
    
    for (const line of lines) {
      // Verificar si la línea contiene alguna palabra clave
      const containsKeyword = CONFIG.KEYWORDS.some(keyword => 
        line.toLowerCase().includes(keyword.toLowerCase())
      );
      
      if (containsKeyword) {
        relevantLines.push(line);
      }
    }
    
    return {
      filePath,
      relevantLines,
      totalRelevantLines: relevantLines.length
    };
  } catch (error) {
    console.error(`Error analizando ${filePath}:`, error.message);
    return {
      filePath,
      relevantLines: [],
      totalRelevantLines: 0,
      error: error.message
    };
  }
}

// Función para capturar logs del servidor en tiempo real
async function capturarLogsEnVivo(duracionSegundos = 60) {
  console.log(`Capturando logs en vivo durante ${duracionSegundos} segundos...`);
  
  // Crear comando según el sistema operativo
  let command;
  if (process.platform === 'win32') {
    // En Windows, usamos PowerShell para capturar la salida
    command = `powershell -Command "Get-Content -Path './logs/app.log' -Wait -Tail 10 | Select-String -Pattern '${CONFIG.KEYWORDS.join('|')}' | Out-String"`;  
  } else {
    // En Linux, usamos tail y grep
    command = `tail -f ./logs/app.log | grep -E '${CONFIG.KEYWORDS.join('|')}'`;
  }
  
  // Ejecutar el comando con un timeout
  const childProcess = exec(command);
  const liveLogLines = [];
  
  childProcess.stdout.on('data', (data) => {
    console.log(data);
    liveLogLines.push(data);
  });
  
  childProcess.stderr.on('data', (data) => {
    console.error(`Error en captura en vivo: ${data}`);
  });
  
  // Esperar el tiempo especificado
  await new Promise(resolve => setTimeout(resolve, duracionSegundos * 1000));
  
  // Matar el proceso
  childProcess.kill();
  
  return liveLogLines.join('');
}

// Función para realizar una prueba de impresión y capturar logs
async function pruebaImpresionConCaptura() {
  console.log('Realizando prueba de impresión y capturando logs...');
  
  // Iniciar captura de logs
  const capturaPromise = capturarLogsEnVivo(30); // Capturar durante 30 segundos
  
  // Esperar 2 segundos antes de iniciar la prueba
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  // Ejecutar prueba de impresión
  console.log('Ejecutando prueba de impresión...');
  try {
    await execCommand('node test_api_impresion.js');
  } catch (error) {
    console.error('Error ejecutando prueba de impresión:', error);
  }
  
  // Esperar a que termine la captura
  const logsCapturados = await capturaPromise;
  
  return logsCapturados;
}

// Función principal
async function analizarLogsImpresion() {
  console.log('=== ANÁLISIS DE LOGS DE IMPRESIÓN ===');
  
  // Resultados del análisis
  const resultados = {
    archivosAnalizados: 0,
    lineasRelevantes: 0,
    erroresEncontrados: 0,
    detalles: []
  };
  
  // 1. Buscar archivos de log en las rutas configuradas
  console.log('\n1. Buscando archivos de log...');
  let todosLosArchivosLog = [];
  
  for (const logPath of CONFIG.LOG_PATHS) {
    try {
      const archivosLog = await buscarArchivosLog(logPath);
      console.log(`  - ${logPath}: ${archivosLog.length} archivos encontrados`);
      todosLosArchivosLog = [...todosLosArchivosLog, ...archivosLog];
    } catch (error) {
      console.error(`Error buscando en ${logPath}:`, error.message);
    }
  }
  
  console.log(`Total: ${todosLosArchivosLog.length} archivos de log encontrados.`);
  
  // 2. Analizar cada archivo de log
  console.log('\n2. Analizando archivos de log...');
  for (const archivoLog of todosLosArchivosLog) {
    const resultado = await analizarArchivoLog(archivoLog);
    resultados.archivosAnalizados++;
    resultados.lineasRelevantes += resultado.totalRelevantLines;
    
    if (resultado.totalRelevantLines > 0) {
      console.log(`  - ${archivoLog}: ${resultado.totalRelevantLines} líneas relevantes`);
      resultados.detalles.push(resultado);
      
      // Contar errores
      const errores = resultado.relevantLines.filter(line => 
        line.toLowerCase().includes('error') || 
        line.toLowerCase().includes('exception') ||
        line.toLowerCase().includes('fail')
      );
      resultados.erroresEncontrados += errores.length;
    }
  }
  
  // 3. Realizar prueba de impresión y capturar logs en vivo
  console.log('\n3. Realizando prueba de impresión con captura de logs...');
  const logsEnVivo = await pruebaImpresionConCaptura();
  
  // 4. Guardar resultados
  console.log('\n4. Guardando resultados del análisis...');
  let contenidoAnalisis = '=== ANÁLISIS DE LOGS DE IMPRESIÓN ===\n';
  contenidoAnalisis += `Fecha: ${new Date().toLocaleString()}\n`;
  contenidoAnalisis += `Archivos analizados: ${resultados.archivosAnalizados}\n`;
  contenidoAnalisis += `Líneas relevantes encontradas: ${resultados.lineasRelevantes}\n`;
  contenidoAnalisis += `Errores encontrados: ${resultados.erroresEncontrados}\n\n`;
  
  // Agregar detalles de cada archivo
  contenidoAnalisis += '=== DETALLES POR ARCHIVO ===\n';
  for (const detalle of resultados.detalles) {
    contenidoAnalisis += `\nArchivo: ${detalle.filePath}\n`;
    contenidoAnalisis += `Líneas relevantes: ${detalle.totalRelevantLines}\n`;
    contenidoAnalisis += '---\n';
    
    for (const linea of detalle.relevantLines) {
      contenidoAnalisis += `${linea}\n`;
    }
    contenidoAnalisis += '---\n';
  }
  
  // Agregar logs capturados en vivo
  contenidoAnalisis += '\n=== LOGS CAPTURADOS EN VIVO ===\n';
  contenidoAnalisis += logsEnVivo || 'No se capturaron logs en vivo.';
  
  // Guardar en archivo
  await fs.writeFile(CONFIG.OUTPUT_FILE, contenidoAnalisis, 'utf8');
  console.log(`Análisis guardado en: ${CONFIG.OUTPUT_FILE}`);
  
  // 5. Mostrar resumen
  console.log('\n=== RESUMEN DEL ANÁLISIS ===');
  console.log(`Archivos analizados: ${resultados.archivosAnalizados}`);
  console.log(`Líneas relevantes encontradas: ${resultados.lineasRelevantes}`);
  console.log(`Errores encontrados: ${resultados.erroresEncontrados}`);
  console.log(`Análisis completo guardado en: ${CONFIG.OUTPUT_FILE}`);
  
  console.log('\n=== RECOMENDACIONES ===');
  console.log('1. Revise el archivo de análisis para ver los errores específicos.');
  console.log('2. Busque patrones en los errores relacionados con impresión.');
  console.log('3. Verifique la configuración de impresoras y permisos.');
  console.log('4. Si hay errores de CUPS en Linux, asegúrese de que esté correctamente instalado.');
  console.log('5. Para errores de acceso a impresoras, verifique permisos de usuario.');
}

// Ejecutar análisis
analizarLogsImpresion().catch(error => {
  console.error('Error ejecutando análisis de logs:', error);
});