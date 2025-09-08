#!/usr/bin/env node

/**
 * AGENTE DE IMPRESIÓN LOCAL
 * 
 * Este agente debe ejecutarse en la PC donde están las impresoras físicas.
 * Consulta al backend por trabajos de impresión pendientes y los ejecuta localmente.
 */

const { printToUSB, detectUSBPrinters } = require('./src/services/usb_printer.service');
const fetch = require('node-fetch');
const fs = require('fs').promises;
const path = require('path');
const readline = require('readline');

// CONFIGURACIÓN
const CONFIG = {
    // URL del backend en producción
    BACKEND_URL: 'http://localhost:3000',
    
    // Intervalo de consulta en milisegundos (5 segundos)
    POLL_INTERVAL: 5000,
    
    // Credenciales para autenticación
       USERNAME: 'admin@local.test',  // Reemplaza con tu nombre de usuario real
       PASSWORD: '123456',  // Reemplaza con tu contraseña real
    
    // Archivo para guardar el token de sesión
    TOKEN_FILE: path.join(__dirname, '.print_agent_token'),
    
    // Log de actividad
    LOG_FILE: path.join(__dirname, 'print_agent.log')
};

class PrintAgent {
    constructor() {
        this.authToken = null;
        this.isRunning = false;
        this.availablePrinters = [];
        this.lastPrinterCheck = 0;
        this.printerCheckInterval = 30000; // 30 segundos
        this.credentials = { username: null, password: null };
    }

    // Solicitar credenciales al usuario
    async promptCredentials() {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        return new Promise((resolve) => {
            rl.question('👤 Usuario (email): ', (username) => {
                rl.question('🔐 Contraseña: ', (password) => {
                    rl.close();
                    resolve({ username: username.trim(), password: password.trim() });
                });
                // Ocultar contraseña en la terminal
                rl.stdoutMuted = true;
                rl._writeToOutput = function _writeToOutput(stringToWrite) {
                    if (rl.stdoutMuted) rl.output.write('*');
                    else rl.output.write(stringToWrite);
                };
            });
        });
    }

    // Cargar credenciales desde archivo (opcional)
    async loadSavedCredentials() {
        try {
            const credFile = path.join(__dirname, '.print_agent_credentials');
            const credData = await fs.readFile(credFile, 'utf8');
            const creds = JSON.parse(credData);
            
            if (creds.username && creds.password) {
                this.credentials = creds;
                this.log('Credenciales cargadas desde archivo');
                return true;
            }
        } catch (error) {
            // No hay archivo de credenciales, es normal
        }
        return false;
    }

    // Guardar credenciales (opcional, con confirmación del usuario)
    async saveCredentials() {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        return new Promise((resolve) => {
            rl.question('💾 ¿Guardar credenciales para próximas veces? (s/N): ', async (answer) => {
                rl.close();
                
                if (answer.toLowerCase() === 's' || answer.toLowerCase() === 'si') {
                    try {
                        const credFile = path.join(__dirname, '.print_agent_credentials');
                        await fs.writeFile(credFile, JSON.stringify(this.credentials, null, 2));
                        this.log('✅ Credenciales guardadas');
                    } catch (error) {
                        this.log(`❌ Error guardando credenciales: ${error.message}`, 'WARN');
                    }
                }
                resolve();
            });
        });
    }

    // Logging con timestamp
    log(message, level = 'INFO') {
        const timestamp = new Date().toISOString();
        const logMessage = `[${timestamp}] [${level}] ${message}`;
        console.log(logMessage);
        
        // Guardar en archivo (opcional)
        this.appendToFile(CONFIG.LOG_FILE, logMessage + '\n').catch(err => {
            console.error('Error escribiendo log:', err.message);
        });
    }

    async appendToFile(filePath, content) {
        try {
            await fs.appendFile(filePath, content);
        } catch (error) {
            // Si el archivo no existe, crearlo
            if (error.code === 'ENOENT') {
                await fs.writeFile(filePath, content);
            } else {
                throw error;
            }
        }
    }

    // Autenticación con el backend
    async authenticate() {
        try {
            this.log('Autenticando con el backend...');
            
            const response = await fetch(`${CONFIG.BACKEND_URL}/api/v1/auth/agent-signin`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    username: 'print_agent',
                    password: 'agent_password_2025'
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Error de autenticación: ${response.status} ${response.statusText} - ${errorText}`);
            }

            const data = await response.json();
            
            if (data.success && data.accessToken) {
                this.authToken = data.accessToken;
                // Guardar token en archivo para persistencia
                await fs.writeFile(CONFIG.TOKEN_FILE, this.authToken);
                this.log('✅ Autenticación exitosa');
                return true;
            }
            
            throw new Error('No se pudo obtener el token de autenticación');
            
        } catch (error) {
            this.log(`❌ Error de autenticación: ${error.message}`, 'ERROR');
            return false;
        }
    }

    // Cargar token guardado
    async loadSavedToken() {
        try {
            const token = await fs.readFile(CONFIG.TOKEN_FILE, 'utf8');
            this.authToken = token.trim();
            this.log('Token cargado desde archivo');
            return true;
        } catch (error) {
            this.log('No hay token guardado, necesario autenticar');
            return false;
        }
    }

    // Verificar si el token es válido
    async validateToken() {
        if (!this.authToken) return false;
        
        try {
            const response = await fetch(`${CONFIG.BACKEND_URL}/api/printer-routing/stations`, {
                headers: {
                    'x-agent-token': this.authToken
                }
            });

            return response.ok;
        } catch (error) {
            return false;
        }
    }

    // Detectar impresoras disponibles
    async updateAvailablePrinters() {
        try {
            const now = Date.now();
            if (now - this.lastPrinterCheck < this.printerCheckInterval) {
                return; // No es tiempo de revisar aún
            }

            this.log('🔍 Detectando impresoras disponibles...');
            this.availablePrinters = await detectUSBPrinters();
            this.lastPrinterCheck = now;
            
            this.log(`📋 ${this.availablePrinters.length} impresoras detectadas:`);
            this.availablePrinters.forEach((printer, i) => {
                this.log(`   ${i + 1}. ${printer.name} (${printer.connectionType}) - ${printer.status}`);
            });
            
        } catch (error) {
            this.log(`❌ Error detectando impresoras: ${error.message}`, 'ERROR');
            this.availablePrinters = [];
        }
    }

    // Obtener trabajos de impresión pendientes
    async getPendingPrintJobs() {
        try {
            const response = await fetch(`${CONFIG.BACKEND_URL}/api/printer-routing/jobs/pending`, {
                headers: {
                    'x-agent-token': this.authToken
                }
            });

            if (!response.ok) {
                if (response.status === 401) {
                    this.log('Token expirado, reautenticando...', 'WARN');
                    this.authToken = null;
                    return null;
                }
                throw new Error(`Error obteniendo trabajos: ${response.status}`);
            }

            const data = await response.json();
            return data.jobs || [];
            
        } catch (error) {
            this.log(`❌ Error obteniendo trabajos: ${error.message}`, 'ERROR');
            return null;
        }
    }

    // Marcar trabajo como completado
    async markJobCompleted(jobId) {
        try {
            const response = await fetch(`${CONFIG.BACKEND_URL}/api/v1/printer-routing/jobs/${jobId}/complete`, {
                method: 'POST',
                headers: {
                    'x-agent-token': this.authToken,
                    'Content-Type': 'application/json'
                }
            });

            return response.ok;
        } catch (error) {
            this.log(`❌ Error marcando trabajo completado: ${error.message}`, 'ERROR');
            return false;
        }
    }

    // Marcar trabajo como fallido
    async markJobFailed(jobId, errorMessage) {
        try {
            const response = await fetch(`${CONFIG.BACKEND_URL}/api/v1/printer-routing/jobs/${jobId}/failed`, {
                method: 'POST',
                headers: {
                    'x-agent-token': this.authToken,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ errorMessage })
            });

            return response.ok;
        } catch (error) {
            this.log(`❌ Error marcando trabajo fallido: ${error.message}`, 'ERROR');
            return false;
        }
    }

    // Procesar un trabajo de impresión
    async processJob(job) {
        try {
            this.log(`🖨️ Procesando trabajo ${job.id} para estación "${job.station_name}"`);
            
            // Determinar qué impresora usar
            let printerName = job.usb_printer_name || job.printer_name;
            
            if (!printerName) {
                this.log(`⚠️ No hay impresora configurada para estación "${job.station_name}"`, 'WARN');
                await this.markJobFailed(job.id, 'No hay impresora configurada');
                return false;
            }

            // Verificar que la impresora existe
            const printerExists = this.availablePrinters.some(p => 
                p.name === printerName || 
                p.name.toLowerCase() === printerName.toLowerCase()
            );

            if (!printerExists) {
                this.log(`❌ Impresora "${printerName}" no encontrada`, 'ERROR');
                this.log(`📋 Impresoras disponibles: ${this.availablePrinters.map(p => p.name).join(', ')}`);
                await this.markJobFailed(job.id, `Impresora "${printerName}" no encontrada`);
                return false;
            }

            // Ejecutar impresión
            this.log(`🖨️ Imprimiendo en "${printerName}"...`);
            const printResult = await printToUSB(printerName, job.content, {
                fontSize: 'large',
                paperWidth: 80
            });

            if (printResult.success) {
                this.log(`✅ Trabajo ${job.id} impreso exitosamente`);
                await this.markJobCompleted(job.id);
                return true;
            } else {
                throw new Error(printResult.error || 'Error desconocido en impresión');
            }

        } catch (error) {
            this.log(`❌ Error procesando trabajo ${job.id}: ${error.message}`, 'ERROR');
            await this.markJobFailed(job.id, error.message);
            return false;
        }
    }

    // Ciclo principal de procesamiento
    async processJobs() {
        try {
            // Actualizar impresoras disponibles
            await this.updateAvailablePrinters();

            // Obtener trabajos pendientes
            const jobs = await this.getPendingPrintJobs();
            
            if (jobs === null) {
                // Error de autenticación, reintentará en el próximo ciclo
                return;
            }

            if (jobs.length === 0) {
                // No hay trabajos, esto es normal
                return;
            }

            this.log(`📋 ${jobs.length} trabajos de impresión pendientes`);

            // Procesar cada trabajo
            let processed = 0;
            for (const job of jobs) {
                const success = await this.processJob(job);
                if (success) processed++;
            }

            if (processed > 0) {
                this.log(`✅ Procesados ${processed}/${jobs.length} trabajos de impresión`);
            }

        } catch (error) {
            this.log(`❌ Error en ciclo de procesamiento: ${error.message}`, 'ERROR');
        }
    }

    // Iniciar el agente
    async start() {
        this.log('🚀 Iniciando Agente de Impresión Local...');
        this.log(`📡 Backend: ${CONFIG.BACKEND_URL}`);
        this.log(`⏱️ Intervalo: ${CONFIG.POLL_INTERVAL}ms`);

        // Intentar cargar credenciales guardadas
        const hasCredentials = await this.loadSavedCredentials();
        
        // Si no hay credenciales guardadas, usar las del CONFIG
        if (!hasCredentials) {
            if (CONFIG.USERNAME && CONFIG.PASSWORD) {
                this.log('Usando credenciales configuradas');
                this.credentials = {
                    username: CONFIG.USERNAME,
                    password: CONFIG.PASSWORD
                };
            } else {
                console.log('\n🔐 === AUTENTICACIÓN REQUERIDA ===');
                console.log('Ingresa tus credenciales de administrador del sistema:');
                this.credentials = await this.promptCredentials();
                console.log(''); // Línea en blanco
                
                // Ofrecer guardar credenciales
                await this.saveCredentials();
            }
        }

        // Intentar cargar token guardado
        const hasToken = await this.loadSavedToken();
        
        // Validar token o autenticar
        if (!hasToken || !(await this.validateToken())) {
            const authSuccess = await this.authenticate();
            if (!authSuccess) {
                this.log('❌ No se pudo autenticar. Deteniendo agente.', 'ERROR');
                this.log('💡 Verifica tus credenciales y conexión a internet');
                return;
            }
        }

        // Detectar impresoras iniciales
        await this.updateAvailablePrinters();

        // Iniciar ciclo de procesamiento
        this.isRunning = true;
        this.log('✅ Agente iniciado. Esperando trabajos de impresión...');

        while (this.isRunning) {
            await this.processJobs();
            
            // Esperar antes del siguiente ciclo
            await new Promise(resolve => setTimeout(resolve, CONFIG.POLL_INTERVAL));
        }
    }

    // Detener el agente
    stop() {
        this.log('🛑 Deteniendo Agente de Impresión...');
        this.isRunning = false;
    }
}

// Manejo de señales para cierre graceful
function setupSignalHandlers(agent) {
    process.on('SIGINT', () => {
        console.log('\n🛑 Recibido SIGINT (Ctrl+C)');
        agent.stop();
        process.exit(0);
    });

    process.on('SIGTERM', () => {
        console.log('\n🛑 Recibido SIGTERM');
        agent.stop();
        process.exit(0);
    });
}

// Punto de entrada principal
async function main() {
    console.log('🖨️ =====================================');
    console.log('🖨️  AGENTE DE IMPRESIÓN LOCAL - v1.0');
    console.log('🖨️ =====================================');
    console.log('');

    // Verificar si hay credenciales configuradas
    if (!CONFIG.USERNAME || !CONFIG.PASSWORD) {
        console.log('❌ERROR: Debes configurar USERNAME y PASSWORD en el archivo');
        console.log('Edita las líneas 18-19 con tus credenciales reales');
        process.exit(1);
    }

    const agent = new PrintAgent();
    setupSignalHandlers(agent);

    try {
        await agent.start();
    } catch (error) {
        console.error('❌ Error fatal:', error);
        process.exit(1);
    }
}

// Ejecutar solo si es llamado directamente
if (require.main === module) {
    main().catch(error => {
        console.error('❌ Error no controlado:', error);
        process.exit(1);
    });
}

module.exports = PrintAgent;
