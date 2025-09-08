const { detectUSBPrinters, getUSBPrinterInfo, printToUSB } = require("../services/usb_printer.service");
const os = require('os');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

// Detectar impresoras USB disponibles
exports.detectUSBPrinters = async (req, res) => {
    try {
        console.log("🔍 Detectando impresoras USB...");
        
        const printers = await detectUSBPrinters();
        
        return res.status(200).json({
            success: true,
            message: "Impresoras USB detectadas",
            printers,
            count: printers.length
        });
        
    } catch (error) {
        console.error("❌ Error detectando impresoras USB:", error);
        return res.status(500).json({
            success: false,
            message: "Error detectando impresoras USB",
            error: error.message
        });
    }
};

// Obtener información de una impresora USB específica
exports.getUSBPrinterInfo = async (req, res) => {
    try {
        const { printerName } = req.params;
        
        if (!printerName) {
            return res.status(400).json({
                success: false,
                message: "Nombre de impresora requerido"
            });
        }
        
        const printerInfo = await getUSBPrinterInfo(printerName);
        
        if (!printerInfo) {
            return res.status(404).json({
                success: false,
                message: "Impresora no encontrada"
            });
        }
        
        return res.status(200).json({
            success: true,
            message: "Información de impresora obtenida",
            data: printerInfo
        });
        
    } catch (error) {
        console.error("❌ Error obteniendo información de impresora USB:", error);
        return res.status(500).json({
            success: false,
            message: "Error obteniendo información de impresora",
            error: error.message
        });
    }
};

// Imprimir directamente a una impresora USB
// En producción, este endpoint CREA un trabajo de impresión para que lo tome el agente local
exports.printToUSB = async (req, res) => {
    try {
        const { printerName, content } = req.body;

        if (!content) {
            return res.status(400).json({ success: false, message: "Contenido requerido para impresión" });
        }

        const tenantId = (req.user && req.user.tenant_id) || 1;

        const { getMySqlPromiseConnection } = require("../config/mysql.db");
        const conn = await getMySqlPromiseConnection();
        try {
            // Asegurar tablas necesarias
            await conn.query(`CREATE TABLE IF NOT EXISTS print_jobs (
                   id INT AUTO_INCREMENT PRIMARY KEY,
                    tenant_id INT NOT NULL,
                    order_id INT,
                    printer_station_id INT NOT NULL,
                    printer_name VARCHAR(255),
                    content TEXT NOT NULL,
                    status ENUM('pending', 'printing', 'completed', 'failed') DEFAULT 'pending',
                    error_message TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    FOREIGN KEY (printer_station_id) REFERENCES printer_stations(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);

            await conn.query(`CREATE TABLE IF NOT EXISTS printer_stations (
                id INT AUTO_INCREMENT PRIMARY KEY,
                tenant_id INT NOT NULL,
                station_name VARCHAR(255) NOT NULL,
                station_type ENUM('kitchen','bar','receipt','general') DEFAULT 'general',
                connection_type ENUM('usb','network','local') DEFAULT 'usb',
                usb_printer_name VARCHAR(255) NULL,
                is_active TINYINT(1) DEFAULT 1,
                is_default TINYINT(1) DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);

            // Buscar estación destino
            let stationId = null;
            let targetPrinter = printerName || null;

            if (printerName) {
                const [rows] = await conn.query(
                    "SELECT id FROM printer_stations WHERE usb_printer_name = ? AND tenant_id = ? LIMIT 1",
                    [printerName, tenantId]
                );
                if (rows.length > 0) stationId = rows[0].id;
            }

            if (!stationId) {
                const [rows] = await conn.query(
                    "SELECT id, usb_printer_name FROM printer_stations WHERE tenant_id = ? AND is_active = 1 AND (station_type = 'receipt' OR station_type = 'general') ORDER BY is_default DESC, (station_type = 'receipt') DESC, id ASC LIMIT 1",
                    [tenantId]
                );
                if (rows.length > 0) {
                    stationId = rows[0].id;
                    if (!targetPrinter) targetPrinter = rows[0].usb_printer_name || null;
                }
            }

            if (!stationId) {
                // Si no hay estación configurada, usar 0 para que el agente haga selección automática
                stationId = 0;
            }

            // Insertar trabajo de impresión
            const [result] = await conn.query(
                "INSERT INTO print_jobs (tenant_id, order_id, printer_station_id, printer_name, content, status, created_at, updated_at) VALUES (?, NULL, ?, ?, ?, 'pending', NOW(), NOW())",
                [tenantId, stationId, targetPrinter, content]
            );

            return res.status(200).json({
                success: true,
                message: "Trabajo de impresión creado",
                jobId: result.insertId,
                stationId,
                printerName: targetPrinter || null
            });
        } finally {
            conn.release();
        }
    } catch (error) {
        console.error("❌ Controller: Error creando trabajo de impresión:", error);
        return res.status(500).json({ success: false, message: "Error creando trabajo de impresión" });
    }
};

// Listar todas las impresoras del sistema (USB + Red + Local)
exports.listAllPrinters = async (req, res) => {
    try {
        console.log("🔍 Listando todas las impresoras del sistema...");
        
        // Detectar TODAS las impresoras (USB, red, locales, etc.)
        const allPrinters = await detectUSBPrinters();
        
        // Clasificar por tipo de conexión
        const printersByType = {
            usb: allPrinters.filter(p => p.connectionType === 'usb'),
            network: allPrinters.filter(p => p.connectionType === 'network'),
            wireless: allPrinters.filter(p => p.connectionType === 'network' && p.printerType === 'wireless'),
            local: allPrinters.filter(p => p.connectionType === 'local'),
            serial: allPrinters.filter(p => p.connectionType === 'serial'),
            virtual: allPrinters.filter(p => p.isVirtual)
        };
        
        // Estadísticas detalladas
        const stats = {
            totalCount: allPrinters.length,
            physicalCount: allPrinters.filter(p => !p.isVirtual).length,
            virtualCount: allPrinters.filter(p => p.isVirtual).length,
            usbCount: printersByType.usb.length,
            networkCount: printersByType.network.length,
            wirelessCount: printersByType.wireless.length,
            localCount: printersByType.local.length,
            serialCount: printersByType.serial.length,
            availableCount: allPrinters.filter(p => p.status === 'Disponible').length,
            offlineCount: allPrinters.filter(p => p.status === 'Sin conexión').length
        };
        
        console.log("📊 Estadísticas de impresoras:");
        console.log(`   - Total: ${stats.totalCount}`);
        console.log(`   - Físicas: ${stats.physicalCount}`);
        console.log(`   - USB: ${stats.usbCount}`);
        console.log(`   - Red: ${stats.networkCount}`);
        console.log(`   - Inalámbricas: ${stats.wirelessCount}`);
        console.log(`   - Disponibles: ${stats.availableCount}`);
        
        return res.status(200).json({
            success: true,
            message: "Impresoras detectadas correctamente",
            printers: allPrinters,
            printersByType: printersByType,
            stats: stats,
            detectionTime: new Date().toISOString(),
            platform: process.platform
        });
        
    } catch (error) {
        console.error("❌ Error listando impresoras:", error);
        return res.status(500).json({
            success: false,
            message: "Error detectando impresoras del sistema",
            error: error.message,
            platform: process.platform
        });
    }
};

// Detectar impresoras específicas de Windows
exports.detectWindowsPrinters = async (req, res) => {
    try {
        console.log("🔍 Detectando impresoras específicas de Windows...");
        
        if (process.platform !== 'win32') {
            return res.status(400).json({
                success: false,
                message: "Este endpoint solo funciona en Windows",
                platform: process.platform
            });
        }
        
        const { stdout } = await execAsync('wmic printer get Name,PortName,DriverName,PrinterStatus /format:csv');
        const lines = stdout.split('\n').filter(line => line.trim() && !line.startsWith('Node'));
        
        const printers = lines.map(line => {
            const parts = line.split(',');
            if (parts.length >= 4) {
                const name = parts[3]?.trim();
                const port = parts[2]?.trim();
                const driver = parts[1]?.trim();
                const status = parts[4]?.trim();
                
                if (name && name !== 'Name') {
                    return {
                        name,
                        port: port || 'Desconocido',
                        driver: driver || 'Desconocido',
                        status: status || 'Desconocido',
                        platform: 'windows',
                        type: port?.includes('USB') ? 'usb' : port?.includes('IP') ? 'network' : 'local',
                        detectedAt: new Date().toISOString()
                    };
                }
            }
            return null;
        }).filter(Boolean);
        
        return res.status(200).json({
            success: true,
            message: "Impresoras de Windows detectadas",
            printers,
            count: printers.length,
            platform: 'windows'
        });
        
    } catch (error) {
        console.error("❌ Error detectando impresoras de Windows:", error);
        return res.status(500).json({
            success: false,
            message: "Error detectando impresoras de Windows",
            error: error.message,
            platform: process.platform
        });
    }
};

// Detectar impresoras específicas de Mac
exports.detectMacPrinters = async (req, res) => {
    try {
        console.log("🔍 Detectando impresoras específicas de Mac...");
        
        if (process.platform !== 'darwin') {
            return res.status(400).json({
                success: false,
                message: "Este endpoint solo funciona en macOS",
                platform: process.platform
            });
        }
        
        const { stdout } = await execAsync('lpstat -p -d');
        const lines = stdout.split('\n');
        const printers = [];
        
        for (const line of lines) {
            if (line.includes('printer')) {
                const match = line.match(/printer\s+(\S+)\s+is\s+(.+)/);
                if (match) {
                    const name = match[1];
                    const info = match[2];
                    
                    printers.push({
                        name,
                        port: 'CUPS',
                        driver: info,
                        status: info.includes('idle') ? 'Disponible' : 'Ocupado',
                        platform: 'mac',
                        type: info.includes('usb') ? 'usb' : info.includes('network') ? 'network' : 'local',
                        detectedAt: new Date().toISOString()
                    });
                }
            }
        }
        
        return res.status(200).json({
            success: true,
            message: "Impresoras de Mac detectadas",
            printers,
            count: printers.length,
            platform: 'mac'
        });
        
    } catch (error) {
        console.error("❌ Error detectando impresoras de Mac:", error);
        return res.status(500).json({
            success: false,
            message: "Error detectando impresoras de Mac",
            error: error.message,
            platform: process.platform
        });
    }
};

// Detectar impresoras específicas de Linux
exports.detectLinuxPrinters = async (req, res) => {
    try {
        console.log("🔍 Detectando impresoras específicas de Linux...");
        
        if (process.platform !== 'linux') {
            return res.status(400).json({
                success: false,
                message: "Este endpoint solo funciona en Linux",
                platform: process.platform
            });
        }
        
        const { stdout } = await execAsync('lpstat -p -d');
        const lines = stdout.split('\n');
        const printers = [];
        
        for (const line of lines) {
            if (line.includes('printer')) {
                const match = line.match(/printer\s+(\S+)\s+is\s+(.+)/);
                if (match) {
                    const name = match[1];
                    const info = match[2];
                    
                    printers.push({
                        name,
                        port: 'CUPS',
                        driver: info,
                        status: info.includes('idle') ? 'Disponible' : 'Ocupado',
                        platform: 'linux',
                        type: info.includes('usb') ? 'usb' : info.includes('network') ? 'network' : 'local',
                        detectedAt: new Date().toISOString()
                    });
                }
            }
        }
        
        return res.status(200).json({
            success: true,
            message: "Impresoras de Linux detectadas",
            printers,
            count: printers.length,
            platform: 'linux'
        });
        
    } catch (error) {
        console.error("❌ Error detectando impresoras de Linux:", error);
        return res.status(500).json({
            success: false,
            message: "Error detectando impresoras de Linux",
            error: error.message,
            platform: process.platform
        });
    }
};

// Endpoint de prueba para detectar impresoras (sin autenticación)
exports.testDetectPrinters = async (req, res) => {
    try {
        console.log("🧪 Test: Detectando impresoras sin autenticación...");
        
        const allPrinters = await detectUSBPrinters();
        
        return res.status(200).json({
            success: true,
            message: "Test: Impresoras detectadas correctamente",
            data: {
                allPrinters,
                count: allPrinters.length,
                platform: process.platform,
                detectedAt: new Date().toISOString()
            }
        });
        
    } catch (error) {
        console.error("❌ Test: Error detectando impresoras:", error);
        return res.status(500).json({
            success: false,
            message: "Test: Error detectando impresoras",
            error: error.message,
            platform: process.platform
        });
    }
};
