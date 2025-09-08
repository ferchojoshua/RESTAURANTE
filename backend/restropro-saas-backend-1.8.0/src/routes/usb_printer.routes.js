const { Router } = require("express");
const {
    isLoggedIn,
    isAuthenticated,
    authorize,
    isSubscriptionActive,
} = require("../middlewares/auth.middleware");
const { SCOPES } = require("../config/user.config");
const {
    detectUSBPrinters,
    getUSBPrinterInfo,
    printToUSB,
    listAllPrinters,
    detectWindowsPrinters,
    detectMacPrinters,
    detectLinuxPrinters,
    testDetectPrinters
} = require("../controllers/usb_printer.controller");

const router = Router();

// Ruta de prueba sin autenticación para desarrollo - Detección completa
router.get("/test-detect", async (req, res) => {
    try {
        console.log("🧪 === PRUEBA DE DETECCIÓN COMPLETA DE IMPRESORAS ===");
        console.log("🖥️ Plataforma:", process.platform);
        console.log("🌍 NODE_ENV:", process.env.NODE_ENV || 'no definido');
        console.log("⏰ Timestamp:", new Date().toISOString());
        
        const { 
            detectUSBPrinters: detectService,
            detectAllPrintersWindows,
            detectNetworkPrintersWindows 
        } = require("../services/usb_printer.service");
        
        // Detección completa
        console.log("🔍 Ejecutando detección completa...");
        const allPrinters = await detectService();
        
        // Detección específica de red (solo en Windows)
        let networkPrinters = [];
        if (process.platform === "win32") {
            console.log("🌐 Ejecutando detección específica de red...");
            networkPrinters = await detectNetworkPrintersWindows();
        }
        
        // Clasificar por tipo
        const printersByType = {
            usb: allPrinters.filter(p => p.connectionType === 'usb'),
            network: allPrinters.filter(p => p.connectionType === 'network'),
            local: allPrinters.filter(p => p.connectionType === 'local'),
            serial: allPrinters.filter(p => p.connectionType === 'serial'),
            virtual: allPrinters.filter(p => p.isVirtual),
            examples: allPrinters.filter(p => p.isDevelopmentExample)
        };
        
        console.log("📊 Resultado de detección completa:");
        console.log("   - Total encontradas:", allPrinters.length);
        console.log("   - USB:", printersByType.usb.length);
        console.log("   - Red:", printersByType.network.length);
        console.log("   - Locales:", printersByType.local.length);
        console.log("   - Serie:", printersByType.serial.length);
        console.log("   - Virtuales:", printersByType.virtual.length);
        console.log("   - Ejemplos:", printersByType.examples.length);
        
        console.log("\n🖨️ Lista detallada:");
        allPrinters.forEach((printer, i) => {
            const typeInfo = printer.isDevelopmentExample ? '[EJEMPLO]' : `[${printer.connectionType?.toUpperCase() || 'REAL'}]`;
            console.log(`   ${i + 1}. ${printer.name} (${printer.port}) ${typeInfo} - ${printer.status}`);
        });
        
        console.log("🧪 === FIN PRUEBA ===");
        
        return res.status(200).json({
            success: true,
            message: "Detección completa de impresoras completada",
            data: {
                allPrinters,
                networkPrinters,
                printersByType,
                stats: {
                    totalCount: allPrinters.length,
                    usbCount: printersByType.usb.length,
                    networkCount: printersByType.network.length,
                    localCount: printersByType.local.length,
                    serialCount: printersByType.serial.length,
                    virtualCount: printersByType.virtual.length,
                    exampleCount: printersByType.examples.length,
                    physicalCount: allPrinters.filter(p => !p.isVirtual && !p.isDevelopmentExample).length
                },
                platform: process.platform,
                environment: process.env.NODE_ENV || 'development',
                timestamp: new Date().toISOString()
            }
        });
        
    } catch (error) {
        console.error("❌ Error en prueba de detección completa:", error);
        return res.status(500).json({
            success: false,
            message: "Error en prueba de detección completa",
            error: error.message,
            stack: error.stack
        });
    }
});

// Ruta de prueba para obtener información detallada de una impresora específica
router.get("/test-info/:printerName", async (req, res) => {
    try {
        const { printerName } = req.params;
        console.log(`🧪 === PRUEBA DE INFORMACIÓN DE IMPRESORA: ${printerName} ===`);
        
        const { getUSBPrinterInfo } = require("../services/usb_printer.service");
        const printerInfo = await getUSBPrinterInfo(decodeURIComponent(printerName));
        
        console.log("📋 Información obtenida:", printerInfo ? "✅ Exitosa" : "❌ No encontrada");
        
        return res.status(200).json({
            success: true,
            message: `Información de impresora ${printerName}`,
            data: {
                printerInfo,
                printerName,
                timestamp: new Date().toISOString()
            }
        });
        
    } catch (error) {
        console.error("❌ Error en prueba de información:", error);
        return res.status(500).json({
            success: false,
            message: "Error obteniendo información de impresora",
            error: error.message
        });
    }
});

// Ruta de prueba para detectar impresoras sin autenticación
router.get("/test-list", async (req, res) => {
    try {
        console.log("🧪 === PRUEBA DE LISTA DE IMPRESORAS (SIN AUTH) ===");
        
        const { listAllPrinters } = require("../controllers/usb_printer.controller");
        
        // Simular req y res para el controlador
        const mockReq = {};
        const mockRes = {
            status: (code) => ({
                json: (data) => {
                    console.log("📊 Respuesta del controlador:", data);
                    return res.status(code).json(data);
                }
            })
        };
        
        await listAllPrinters(mockReq, mockRes);
        
    } catch (error) {
        console.error("❌ Error en prueba de lista:", error);
        return res.status(500).json({
            success: false,
            message: "Error en prueba de lista",
            error: error.message
        });
    }
});

// Ruta de prueba para imprimir sin autenticación
router.post("/test-print", async (req, res) => {
    try {
        const { printerName, content, options } = req.body;
        console.log(`🧪 === PRUEBA DE IMPRESIÓN: ${printerName} ===`);
        console.log("🖨️ Contenido:", content ? content.substring(0, 100) + "..." : "No content");
        console.log("🔧 Opciones:", options);
        
        if (!printerName || !content) {
            return res.status(400).json({
                success: false,
                message: "Se requiere printerName y content"
            });
        }
        
        const { printToUSB, printToPOSPrinter } = require("../services/usb_printer.service");
        
        // Detectar si es impresora POS para usar método directo
        const isPOSPrinter = printerName.toLowerCase().includes('pos') || 
                            printerName.toLowerCase().includes('thermal') ||
                            printerName.toLowerCase().includes('80') ||
                            printerName.toLowerCase().includes('58');
        
        let result;
        if (isPOSPrinter) {
            console.log("🖨️ Usando método POS directo para:", printerName);
            result = await printToPOSPrinter(printerName, content, options || {});
        } else {
            console.log("🖨️ Usando método estándar para:", printerName);
            result = await printToUSB(printerName, content, options || {});
        }
        
        console.log("📋 Resultado de impresión:", result.success ? "✅ Exitosa" : "❌ Falló");
        console.log("📋 Mensaje:", result.message);
        
        return res.status(result.success ? 200 : 500).json({
            success: result.success,
            message: result.message || "Resultado de prueba de impresión",
            data: result,
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error("❌ Error en prueba de impresión:", error);
        return res.status(500).json({
            success: false,
            message: "Error en prueba de impresión",
            error: error.message
        });
    }
});

// Detectar impresoras USB disponibles
router.get(
    "/detect",
    isLoggedIn,
    isAuthenticated,
    isSubscriptionActive,
    authorize([SCOPES.SETTINGS]),
    detectUSBPrinters
);

// Obtener información de una impresora USB específica
router.get(
    "/info/:printerName",
    isLoggedIn,
    isAuthenticated,
    isSubscriptionActive,
    authorize([SCOPES.SETTINGS]),
    getUSBPrinterInfo
);

// Imprimir directamente a una impresora USB
router.post(
    "/print",
    isLoggedIn,
    isAuthenticated,
    isSubscriptionActive,
    authorize([SCOPES.SETTINGS]),
    printToUSB
);

// Listar todas las impresoras (USB + Red)
router.get(
    "/list",
    isLoggedIn,
    isAuthenticated,
    isSubscriptionActive,
    authorize([SCOPES.SETTINGS]),
    listAllPrinters
);

// Detectar impresoras específicas de Windows
router.get(
    "/detect/windows",
    isLoggedIn,
    isAuthenticated,
    isSubscriptionActive,
    authorize([SCOPES.SETTINGS]),
    detectWindowsPrinters
);

// Detectar impresoras específicas de Mac
router.get(
    "/detect/mac",
    isLoggedIn,
    isAuthenticated,
    isSubscriptionActive,
    authorize([SCOPES.SETTINGS]),
    detectMacPrinters
);

// Detectar impresoras específicas de Linux
router.get(
    "/detect/linux",
    isLoggedIn,
    isAuthenticated,
    isSubscriptionActive,
    authorize([SCOPES.SETTINGS]),
    detectLinuxPrinters
);

// Rutas de prueba sin autenticación para desarrollo
router.get("/test-detect-platform", testDetectPrinters);
router.get("/test-detect/windows", detectWindowsPrinters);
router.get("/test-detect/mac", detectMacPrinters);
router.get("/test-detect/linux", detectLinuxPrinters);

module.exports = router;
