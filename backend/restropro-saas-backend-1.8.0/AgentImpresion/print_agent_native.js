#!/usr/bin/env node

/**
 * AGENTE DE IMPRESIÓN - SOLO MÓDULOS NATIVOS
 * 
 * Este agente usa únicamente módulos nativos de Node.js (sin dependencias externas).
 * Perfecto para instalación en cualquier PC sin problemas de dependencias.
 */

const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const https = require('https');
const http = require('http');
const { URL } = require('url');

const execAsync = promisify(exec);

// CONFIGURACIÓN
const CONFIG = {
    // URL del backend en producción
    BACKEND_URL: 'https://apilimonysal.yeradsystems.com',
    
    // Intervalo de consulta en milisegundos (5 segundos)
    POLL_INTERVAL: 5000,
    
    // Log de actividad
    LOG_FILE: path.join(__dirname, 'agente_impresion.log')
};

class PrintAgentNative {
    constructor() {
        this.isRunning = false;
        this.availablePrinters = [];
        this.lastPrinterCheck = 0;
        this.printerCheckInterval = 30000; // 30 segundos
    }

    // Logging
    log(message, level = 'INFO') {
        const timestamp = new Date().toISOString();
        const logMessage = `[${timestamp}] [${level}] ${message}`;
        
        console.log(logMessage);
        
        // Guardar en archivo de log (opcional)
        this.saveToLogFile(logMessage).catch(() => {});
    }

    // Guardar log en archivo
    async saveToLogFile(message) {
        try {
            await fs.appendFile(CONFIG.LOG_FILE, message + '\\n');
        } catch (error) {
            // Ignorar errores de escritura de log
        }
    }

    // Hacer petición HTTP/HTTPS usando módulos nativos
    async makeRequest(url, options = {}) {
        return new Promise((resolve, reject) => {
            const urlObj = new URL(url);
            const isHttps = urlObj.protocol === 'https:';
            const client = isHttps ? https : http;
            
            const requestOptions = {
                hostname: urlObj.hostname,
                port: urlObj.port || (isHttps ? 443 : 80),
                path: urlObj.pathname + urlObj.search,
                method: options.method || 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    'User-Agent': 'PrintAgent/1.0',
                    ...options.headers
                }
            };

            const req = client.request(requestOptions, (res) => {
                let data = '';
                
                res.on('data', (chunk) => {
                    data += chunk;
                });
                
                res.on('end', () => {
                    try {
                        const response = {
                            status: res.statusCode,
                            ok: res.statusCode >= 200 && res.statusCode < 300,
                            data: data ? JSON.parse(data) : null,
                            text: data
                        };
                        resolve(response);
                    } catch (error) {
                        resolve({
                            status: res.statusCode,
                            ok: res.statusCode >= 200 && res.statusCode < 300,
                            data: null,
                            text: data
                        });
                    }
                });
            });

            req.on('error', (error) => {
                reject(error);
            });

            if (options.body) {
                req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
            }

            req.end();
        });
    }

    // Detectar impresoras usando PowerShell directamente
    async detectPrinters() {
        const now = Date.now();
        if (now - this.lastPrinterCheck < this.printerCheckInterval) {
            return this.availablePrinters;
        }

        try {
            this.log('🔍 Detectando impresoras...');
            
            const command = `powershell -Command "Get-WmiObject -Class Win32_Printer | Select-Object Name, DriverName, PortName, PrinterStatus | ConvertTo-Json"`;
            
            const { stdout } = await execAsync(command);
            
            if (stdout.trim()) {
                const printersData = JSON.parse(stdout);
                const printers = Array.isArray(printersData) ? printersData : [printersData];
                
                this.availablePrinters = printers.map(printer => ({
                    name: printer.Name,
                    driver: printer.DriverName,
                    port: printer.PortName,
                    status: printer.PrinterStatus === 3 ? 'ready' : 'not_ready',
                    type: this.classifyPrinterType(printer.Name, printer.DriverName)
                }));
                
                this.lastPrinterCheck = now;
                
                this.log(`📋 ${this.availablePrinters.length} impresoras detectadas`);
                this.availablePrinters.forEach(printer => {
                    this.log(`  - ${printer.name} (${printer.type})`);
                });
                
                return this.availablePrinters;
            }
            
        } catch (error) {
            this.log(`❌ Error detectando impresoras: ${error.message}`, 'ERROR');
        }
        
        return [];
    }

    // Clasificar tipo de impresora
    classifyPrinterType(name, driver) {
        const nameUpper = name.toUpperCase();
        const driverUpper = (driver || '').toUpperCase();
        
        if (nameUpper.includes('POS-') || nameUpper.includes('THERMAL') || 
            driverUpper.includes('POS') || driverUpper.includes('THERMAL')) {
            return 'thermal';
        }
        
        if (nameUpper.includes('PDF') || nameUpper.includes('XPS') || 
            nameUpper.includes('ONENOTE') || nameUpper.includes('FAX')) {
            return 'virtual';
        }
        
        if (nameUpper.includes('EPSON') || nameUpper.includes('CANON') || 
            nameUpper.includes('HP') || nameUpper.includes('BROTHER')) {
            return 'inkjet';
        }
        
        return 'unknown';
    }

    // Seleccionar mejor impresora disponible
    selectBestPrinter(preferredName = null) {
        if (!this.availablePrinters.length) {
            return null;
        }

        // Si se especifica una impresora, buscarla
        if (preferredName) {
            const found = this.availablePrinters.find(p => 
                p.name === preferredName || p.name.includes(preferredName)
            );
            if (found) return found;
        }

        // Prioridad: thermal > inkjet > cualquier física > primera disponible
        const priorities = ['thermal', 'inkjet', 'unknown'];
        
        for (const type of priorities) {
            const printer = this.availablePrinters.find(p => 
                p.type === type && p.type !== 'virtual' && p.status === 'ready'
            );
            if (printer) return printer;
        }

        // Fallback: primera impresora disponible
        return this.availablePrinters[0];
    }

    // Imprimir usando PowerShell
    async printContent(content, printerName = null) {
        try {
            const printer = this.selectBestPrinter(printerName);
            if (!printer) {
                throw new Error('No hay impresoras disponibles');
            }

            this.log(`🖨️ Imprimiendo en: ${printer.name}`);

            // Crear archivo temporal HTML
            const tempFile = path.join(__dirname, `temp_print_${Date.now()}.html`);
            
            const htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        body { 
            font-family: 'Courier New', monospace; 
            font-size: 12pt; 
            margin: 10px; 
            line-height: 1.2;
        }
        .large { font-size: 16pt; font-weight: bold; }
        .center { text-align: center; }
        .receipt { max-width: 300px; margin: 0 auto; }
    </style>
</head>
<body>
    <div class="receipt">
        ${content}
    </div>
</body>
</html>`;

            await fs.writeFile(tempFile, htmlContent, 'utf8');

            // Imprimir usando PowerShell
            const printCommand = `powershell -WindowStyle Hidden -Command "Start-Process -FilePath '${tempFile}' -Verb PrintTo -ArgumentList '${printer.name}' -Wait"`;
            
            await execAsync(printCommand);

            // Limpiar archivo temporal después de un delay
            setTimeout(async () => {
                try {
                    await fs.unlink(tempFile);
                } catch (e) {
                    // Ignorar errores de limpieza
                }
            }, 5000);

            this.log(`✅ Impresión enviada a ${printer.name}`);
            return { success: true, printer: printer.name };

        } catch (error) {
            this.log(`❌ Error imprimiendo: ${error.message}`, 'ERROR');
            return { success: false, error: error.message };
        }
    }

    // Obtener trabajos de impresión pendientes
    async getPendingJobs() {
        try {
            const response = await this.makeRequest(`${CONFIG.BACKEND_URL}/api/v1/printer-routing/public/jobs/pending`);

            if (response.ok) {
                return response.data || [];
            } else {
                this.log(`⚠️ No se pudieron obtener trabajos: ${response.status}`, 'WARN');
                return [];
            }
        } catch (error) {
            this.log(`❌ Error obteniendo trabajos: ${error.message}`, 'ERROR');
            return [];
        }
    }

    // Procesar un trabajo de impresión
    async processJob(job) {
        try {
            this.log(`🖨️ Procesando trabajo: ${job.id} - ${job.station_name}`);
            
            const result = await this.printContent(job.content, job.usb_printer_name);

            if (result.success) {
                this.log(`✅ Trabajo ${job.id} impreso correctamente`);
                await this.markJobComplete(job.id);
            } else {
                this.log(`❌ Error imprimiendo trabajo ${job.id}: ${result.error}`, 'ERROR');
                await this.markJobFailed(job.id, result.error);
            }

        } catch (error) {
            this.log(`❌ Error procesando trabajo ${job.id}: ${error.message}`, 'ERROR');
            await this.markJobFailed(job.id, error.message);
        }
    }

    // Marcar trabajo como completado
    async markJobComplete(jobId) {
        try {
            await this.makeRequest(`${CONFIG.BACKEND_URL}/api/v1/printer-routing/public/jobs/${jobId}/complete`, {
                method: 'POST'
            });
        } catch (error) {
            this.log(`⚠️ No se pudo marcar trabajo ${jobId} como completado`, 'WARN');
        }
    }

    // Marcar trabajo como fallido
    async markJobFailed(jobId, error) {
        try {
            await this.makeRequest(`${CONFIG.BACKEND_URL}/api/v1/printer-routing/public/jobs/${jobId}/failed`, {
                method: 'POST',
                body: { error }
            });
        } catch (err) {
            this.log(`⚠️ No se pudo marcar trabajo ${jobId} como fallido`, 'WARN');
        }
    }

    // Ciclo principal de procesamiento
    async processingLoop() {
        while (this.isRunning) {
            try {
                // Obtener trabajos pendientes
                const jobs = await this.getPendingJobs();
                
                if (jobs.length > 0) {
                    this.log(`📋 ${jobs.length} trabajo(s) pendiente(s)`);
                    
                    // Procesar cada trabajo
                    for (const job of jobs) {
                        if (!this.isRunning) break;
                        await this.processJob(job);
                    }
                }

                // Esperar antes del siguiente ciclo
                await this.sleep(CONFIG.POLL_INTERVAL);
                
            } catch (error) {
                this.log(`❌ Error en ciclo de procesamiento: ${error.message}`, 'ERROR');
                await this.sleep(CONFIG.POLL_INTERVAL * 2);
            }
        }
    }

    // Utilidad para esperar
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Iniciar el agente
    async start() {
        this.log('🚀 Iniciando Agente de Impresión (Módulos Nativos)...');
        this.log(`📡 Backend: ${CONFIG.BACKEND_URL}`);
        this.log(`⏱️ Intervalo: ${CONFIG.POLL_INTERVAL}ms`);
        this.log(`💻 PC: ${require('os').hostname()}`);

        // Detectar impresoras iniciales
        await this.detectPrinters();

        // Iniciar ciclo de procesamiento
        this.isRunning = true;
        this.log('✅ Agente iniciado correctamente');
        this.log('📋 Consultando trabajos de impresión...');
        
        await this.processingLoop();
    }

    // Detener el agente
    stop() {
        this.log('🛑 Deteniendo agente...');
        this.isRunning = false;
    }
}

// Manejo de señales del sistema
process.on('SIGINT', () => {
    console.log('\\n🛑 Recibida señal de interrupción (Ctrl+C)');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\\n🛑 Recibida señal de terminación');
    process.exit(0);
});

// Iniciar el agente
async function main() {
    const agent = new PrintAgentNative();
    
    try {
        await agent.start();
    } catch (error) {
        console.error('❌ Error fatal:', error.message);
        process.exit(1);
    }
}

// Ejecutar solo si es el archivo principal
if (require.main === module) {
    main();
}

module.exports = PrintAgentNative;
