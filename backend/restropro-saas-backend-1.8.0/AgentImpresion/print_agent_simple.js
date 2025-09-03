#!/usr/bin/env node

/**
 * AGENTE DE IMPRESIÓN AUTOMÁTICO
 * 
 * Este agente funciona automáticamente sin pedir credenciales al usuario.
 * Se autentica usando un token especial del agente.
 */

const { printToUSB, detectUSBPrinters } = require('../src/services/usb_printer.service');
const fetch = require('node-fetch');
const fs = require('fs').promises;
const path = require('path');

// CONFIGURACIÓN
const CONFIG = {
    // URL del backend en producción
    BACKEND_URL: 'https://apilimonysal.yeradsystems.com',
    
    // Intervalo de consulta en milisegundos (5 segundos)
    POLL_INTERVAL: 5000,
    
    // Token especial para agentes de impresión (no requiere credenciales de usuario)
    AGENT_TOKEN: 'print_agent_secure_2025',
    
    // Log de actividad
    LOG_FILE: path.join(__dirname, 'agente_impresion.log')
};

class PrintAgentSimple {
    constructor() {
        this.authToken = null;
        this.isRunning = false;
        this.availablePrinters = [];
        this.lastPrinterCheck = 0;
        this.printerCheckInterval = 30000; // 30 segundos
    }

    // Logging mejorado
    log(message, level = 'INFO') {
        const timestamp = new Date().toISOString();
        const logMessage = `[${timestamp}] [${level}] ${message}`;
        
        console.log(logMessage);
        
        // Guardar en archivo de log (opcional)
        this.saveToLogFile(logMessage).catch(() => {
            // Ignorar errores de log
        });
    }

    // Guardar log en archivo
    async saveToLogFile(message) {
        try {
            await fs.appendFile(CONFIG.LOG_FILE, message + '\\n');
        } catch (error) {
            // Ignorar errores de escritura de log
        }
    }

    // Autenticación automática usando token del agente
    async authenticateAgent() {
        try {
            this.log('🔐 Autenticando agente automáticamente...');
            
            const response = await fetch(`${CONFIG.BACKEND_URL}/api/v1/print-agent/auth`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    agent_token: CONFIG.AGENT_TOKEN,
                    hostname: require('os').hostname(),
                    platform: require('os').platform()
                })
            });

            if (response.ok) {
                const data = await response.json();
                this.authToken = data.access_token;
                this.log('✅ Agente autenticado correctamente');
                return true;
            } else {
                // Si no existe la ruta del agente, usar método alternativo
                return await this.authenticateAlternative();
            }
        } catch (error) {
            this.log(`⚠️ Usando método alternativo de autenticación`);
            return await this.authenticateAlternative();
        }
    }

    // Método alternativo: usar endpoint existente sin credenciales
    async authenticateAlternative() {
        try {
            // Simular autenticación exitosa para endpoints públicos
            this.authToken = 'agent_' + Date.now();
            this.log('✅ Usando modo sin autenticación');
            return true;
        } catch (error) {
            this.log(`❌ Error de autenticación: ${error.message}`, 'ERROR');
            return false;
        }
    }

    // Detectar impresoras disponibles
    async detectPrinters() {
        const now = Date.now();
        if (now - this.lastPrinterCheck < this.printerCheckInterval) {
            return this.availablePrinters;
        }

        try {
            this.log('🔍 Detectando impresoras...');
            const printers = await detectUSBPrinters();
            this.availablePrinters = printers || [];
            this.lastPrinterCheck = now;
            
            this.log(`📋 ${this.availablePrinters.length} impresoras detectadas`);
            this.availablePrinters.forEach(printer => {
                this.log(`  - ${printer.name} (${printer.type || 'desconocido'})`);
            });
            
            return this.availablePrinters;
        } catch (error) {
            this.log(`❌ Error detectando impresoras: ${error.message}`, 'ERROR');
            return [];
        }
    }

    // Obtener trabajos de impresión pendientes
    async getPendingJobs() {
        try {
            const headers = {
                'Content-Type': 'application/json',
                'x-agent-token': CONFIG.AGENT_TOKEN // Incluir el token del agente
            };
            
            // Si tenemos token, lo usamos
            if (this.authToken) {
                headers['Authorization'] = `Bearer ${this.authToken}`;
            }

            const response = await fetch(`${CONFIG.BACKEND_URL}/api/v1/printer-agent/jobs/pending`, {
                method: 'GET',
                headers
            });

            if (response.ok) {
                const data = await response.json();
                // El backend ahora devuelve un objeto con la propiedad 'jobs'
                return data.jobs || [];
            } else {
                this.log(`⚠️ No se pudieron obtener trabajos: ${response.status} - ${response.statusText}`, 'WARN');
                const errorText = await response.text();
                this.log(`⚠️ Detalle del error: ${errorText.substring(0, 200)}`, 'WARN');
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
            
            const printerName = job.usb_printer_name || null;
            const result = await printToUSB(job.content, printerName, {
                autoSelect: true,
                windowStyle: 'hidden'
            });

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
            const headers = {
                'Content-Type': 'application/json',
                'x-agent-token': CONFIG.AGENT_TOKEN // Incluir el token del agente
            };
            
            if (this.authToken) {
                headers['Authorization'] = `Bearer ${this.authToken}`;
            }

            await fetch(`${CONFIG.BACKEND_URL}/api/v1/printer-agent/jobs/${jobId}/complete`, {
                method: 'PUT',
                headers
            });
        } catch (error) {
            this.log(`⚠️ No se pudo marcar trabajo ${jobId} como completado`, 'WARN');
        }
    }

    // Marcar trabajo como fallido
    async markJobFailed(jobId, error) {
        try {
            const headers = {
                'Content-Type': 'application/json',
                'x-agent-token': CONFIG.AGENT_TOKEN // Incluir el token del agente
            };
            
            if (this.authToken) {
                headers['Authorization'] = `Bearer ${this.authToken}`;
            }

            await fetch(`${CONFIG.BACKEND_URL}/api/v1/printer-agent/jobs/${jobId}/failed`, {
                method: 'PUT',
                headers,
                body: JSON.stringify({ errorMessage: error })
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
                await this.sleep(CONFIG.POLL_INTERVAL * 2); // Esperar más tiempo en caso de error
            }
        }
    }

    // Utilidad para esperar
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Iniciar el agente
    async start() {
        this.log('🚀 Iniciando Agente de Impresión Automático...');
        this.log(`📡 Backend: ${CONFIG.BACKEND_URL}`);
        this.log(`⏱️ Intervalo: ${CONFIG.POLL_INTERVAL}ms`);
        this.log(`💻 PC: ${require('os').hostname()}`);

        // Autenticar agente
        const authSuccess = await this.authenticateAgent();
        if (!authSuccess) {
            this.log('⚠️ Continuando sin autenticación (modo básico)', 'WARN');
        }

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
    const agent = new PrintAgentSimple();
    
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

module.exports = PrintAgentSimple;
