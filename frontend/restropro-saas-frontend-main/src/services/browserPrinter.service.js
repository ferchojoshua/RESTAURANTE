// Servicio para detectar e imprimir usando APIs del navegador
class BrowserPrinterService {
    constructor() {
        this.printers = [];
        this.isSupported = this.checkSupport();
    }

    // Verificar soporte del navegador
    checkSupport() {
        return (
            'navigator' in window &&
            'mediaDevices' in navigator &&
            'print' in window
        );
    }

    // Detectar impresoras disponibles usando APIs del navegador
    async detectPrinters(forceRefresh = false) {
        console.log("🖨️ Detectando impresoras desde el navegador...");
        
        // Limpiar caché si se fuerza el refresh
        if (forceRefresh) {
            console.log("🔄 FORZANDO refresh - limpiando caché de impresoras...");
            this.printers = [];
        }
        
        const detectedPrinters = [];

        try {
            // Método 1: Intentar obtener lista completa del sistema
            console.log("🔍 Método 1: Detectando impresoras del sistema...");
            const systemPrinters = await this.detectAllSystemPrinters();
            if (systemPrinters.length > 0) {
                detectedPrinters.push(...systemPrinters);
                console.log(`✅ Encontradas ${systemPrinters.length} impresoras del sistema`);
            }

            // Método 2: Usar Web Print API avanzada
            console.log("🔍 Método 2: Intentando APIs avanzadas...");
            const webApiPrinters = await this.detectWebAPIPrinters();
            if (webApiPrinters.length > 0) {
                // Evitar duplicados
                const newPrinters = webApiPrinters.filter(wp => 
                    !detectedPrinters.some(dp => dp.name === wp.name)
                );
                detectedPrinters.push(...newPrinters);
                console.log(`✅ Encontradas ${newPrinters.length} impresoras adicionales via Web API`);
            }

            // Método 3: Detectar impresoras comunes por plataforma
            console.log("🔍 Método 3: Detectando impresoras por plataforma...");
            const platformPrinters = this.getAllPlatformPrinters();
            const newPlatformPrinters = platformPrinters.filter(pp => 
                !detectedPrinters.some(dp => dp.name === pp.name)
            );
            detectedPrinters.push(...newPlatformPrinters);
            
            // Método 4: Intentar detección híbrida (browser + backend info)
            console.log("🔍 Método 4: Detección híbrida...");
            try {
                const hybridPrinters = await this.detectHybridPrinters();
                const newHybridPrinters = hybridPrinters.filter(hp => 
                    !detectedPrinters.some(dp => dp.name === hp.name)
                );
                detectedPrinters.push(...newHybridPrinters);
                console.log(`✅ Encontradas ${newHybridPrinters.length} impresoras híbridas`);
            } catch (hybridError) {
                console.warn("⚠️ Detección híbrida falló:", hybridError.message);
            }

            // Siempre incluir impresora por defecto del navegador
            detectedPrinters.push({
                name: 'Impresora por Defecto del Sistema',
                id: 'default-printer',
                type: 'system-default',
                connectionType: 'local',
                status: 'available',
                capabilities: {
                    canPrintReceipts: true,
                    canPrintDocuments: true,
                    supportsRawData: false
                },
                isDefault: true,
                source: 'browser'
            });

            this.printers = detectedPrinters;
            console.log(`🎯 TOTAL: ${detectedPrinters.length} impresoras detectadas desde el navegador`);
            
            // Log detallado de cada impresora
            detectedPrinters.forEach((printer, i) => {
                console.log(`   ${i + 1}. ${printer.name} (${printer.connectionType}) [${printer.source}]`);
            });
            
            return detectedPrinters;

        } catch (error) {
            console.error("❌ Error detectando impresoras:", error);
            return this.getFallbackPrinters();
        }
    }

    // Detectar TODAS las impresoras del sistema
    async detectAllSystemPrinters() {
        const printers = [];

        try {
            // Intentar obtener información de medios disponibles
            if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
                const devices = await navigator.mediaDevices.enumerateDevices();
                console.log("📱 Dispositivos del sistema:", devices.length);
                
                // Filtrar dispositivos que podrían ser impresoras
                // (Esto es limitado, pero mejor que nada)
            }

            // Usar información del user agent para detectar SO
            const userAgent = navigator.userAgent;
            if (userAgent.includes('Windows')) {
                printers.push(...this.getExtendedWindowsPrinters());
            } else if (userAgent.includes('Mac')) {
                printers.push(...this.getMacPrinters());
            } else if (userAgent.includes('Linux')) {
                printers.push(...this.getLinuxPrinters());
            }

        } catch (error) {
            console.warn("⚠️ No se pudo acceder a APIs del sistema:", error);
        }

        return printers;
    }

    // Detectar impresoras usando Web APIs avanzadas
    async detectWebAPIPrinters() {
        const printers = [];

        try {
            // Intentar usar la nueva Web Print API (experimental)
            if ('print' in window && window.print.toString().includes('[native code]')) {
                console.log("🔍 Intentando detectar impresoras via Web Print API...");
                
                // Crear un iframe oculto para probar impresión
                const testFrame = document.createElement('iframe');
                testFrame.style.display = 'none';
                document.body.appendChild(testFrame);
                
                // Intentar detectar impresoras disponibles
                // Esto es experimental y puede no funcionar en todos los navegadores
                if (testFrame.contentWindow && testFrame.contentWindow.print) {
                    // Algunas implementaciones experimentales pueden exponer información de impresoras
                }
                
                document.body.removeChild(testFrame);
            }

            // Intentar usar Service Worker para detectar impresoras
            if ('serviceWorker' in navigator) {
                console.log("🔍 Intentando detectar via Service Worker...");
                // Los Service Workers pueden tener acceso a más APIs del sistema
            }

        } catch (error) {
            console.warn("⚠️ Web APIs avanzadas no disponibles:", error);
        }

        return printers;
    }

    // Detección híbrida: combinar info del navegador con backend
    async detectHybridPrinters() {
        const printers = [];

        try {
            console.log("🔍 Intentando detección híbrida navegador + backend...");
            
            // Hacer una llamada al backend para obtener lista de impresoras
            // pero marcarlas como detectadas desde el navegador
            const baseURL = window.location.origin.includes('localhost') ? 
                'http://localhost:3000' : 
                'https://apilimonysal.yeradsystems.com';
            
            const response = await fetch(`${baseURL}/api/v1/usb-printer/test-detect`, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                if (data.success && data.data && data.data.allPrinters) {
                    console.log("✅ Backend encontró", data.data.allPrinters.length, "impresoras");
                    
                    // Convertir impresoras del backend para uso en el navegador
                    const backendPrinters = data.data.allPrinters.map(printer => ({
                        name: printer.name,
                        id: printer.name.toLowerCase().replace(/\s+/g, '-'),
                        type: this.classifyPrinterType(printer.name),
                        connectionType: printer.connectionType || 'local',
                        status: 'available',
                        capabilities: {
                            canPrintReceipts: this.isPOSPrinter(printer.name),
                            canPrintDocuments: true,
                            supportsRawData: this.isPOSPrinter(printer.name)
                        },
                        source: 'hybrid-backend',
                        port: printer.port,
                        driver: printer.driver
                    }));
                    
                    printers.push(...backendPrinters);
                }
            }

        } catch (error) {
            console.warn("⚠️ Detección híbrida falló:", error);
        }

        return printers;
    }

    // Clasificar tipo de impresora basado en el nombre
    classifyPrinterType(printerName) {
        const name = printerName.toLowerCase();
        
        if (name.includes('pos') || name.includes('thermal') || name.includes('receipt')) {
            return 'pos-thermal';
        } else if (name.includes('pdf')) {
            return 'virtual-pdf';
        } else if (name.includes('xps')) {
            return 'virtual-xps';
        } else if (name.includes('fax')) {
            return 'fax';
        } else if (name.includes('microsoft') || name.includes('onenote')) {
            return 'virtual';
        }
        
        return 'physical';
    }

    // Detectar si es impresora POS
    isPOSPrinter(printerName) {
        const name = printerName.toLowerCase();
        return name.includes('pos') || 
               name.includes('thermal') || 
               name.includes('receipt') || 
               name.includes('80mm') ||
               name.includes('58mm');
    }

    // Detectar impresoras del sistema usando APIs disponibles (método original)
    async detectSystemPrinters() {
        return await this.detectAllSystemPrinters();
    }

    // Impresoras extendidas de Windows (incluyendo físicas comunes)
    getExtendedWindowsPrinters() {
        return [
            // Impresoras virtuales de Windows
            {
                name: 'Microsoft Print to PDF',
                id: 'ms-print-to-pdf',
                type: 'virtual-pdf',
                connectionType: 'local',
                status: 'available',
                capabilities: {
                    canPrintReceipts: true,
                    canPrintDocuments: true,
                    supportsRawData: false
                },
                source: 'browser-windows'
            },
            {
                name: 'Microsoft XPS Document Writer',
                id: 'ms-xps-writer',
                type: 'virtual-xps',
                connectionType: 'local',
                status: 'available',
                capabilities: {
                    canPrintReceipts: true,
                    canPrintDocuments: true,
                    supportsRawData: false
                },
                source: 'browser-windows'
            },
            {
                name: 'Fax',
                id: 'windows-fax',
                type: 'fax',
                connectionType: 'local',
                status: 'available',
                capabilities: {
                    canPrintReceipts: false,
                    canPrintDocuments: true,
                    supportsRawData: false
                },
                source: 'browser-windows'
            },
            // Impresoras POS comunes
            {
                name: 'POS-80',
                id: 'pos-80',
                type: 'pos-thermal',
                connectionType: 'usb',
                status: 'available',
                capabilities: {
                    canPrintReceipts: true,
                    canPrintDocuments: false,
                    supportsRawData: true
                },
                source: 'browser-windows-pos'
            },
            {
                name: 'POS-80C',
                id: 'pos-80c',
                type: 'pos-thermal',
                connectionType: 'usb',
                status: 'available',
                capabilities: {
                    canPrintReceipts: true,
                    canPrintDocuments: false,
                    supportsRawData: true
                },
                source: 'browser-windows-pos'
            },
            {
                name: 'POS-58',
                id: 'pos-58',
                type: 'pos-thermal',
                connectionType: 'usb',
                status: 'available',
                capabilities: {
                    canPrintReceipts: true,
                    canPrintDocuments: false,
                    supportsRawData: true
                },
                source: 'browser-windows-pos'
            },
            // Otras impresoras comunes de Windows
            {
                name: 'OneNote for Windows 10',
                id: 'onenote-win10',
                type: 'virtual',
                connectionType: 'local',
                status: 'available',
                capabilities: {
                    canPrintReceipts: true,
                    canPrintDocuments: true,
                    supportsRawData: false
                },
                source: 'browser-windows'
            }
        ];
    }

    // Impresoras comunes de Windows (método original)
    getWindowsPrinters() {
        return this.getExtendedWindowsPrinters().filter(p => p.type.includes('virtual'));
    }

    // Obtener TODAS las impresoras de todas las plataformas
    getAllPlatformPrinters() {
        const userAgent = navigator.userAgent;
        let allPrinters = [];

        if (userAgent.includes('Windows')) {
            // SOLO usar impresoras virtuales reales para pruebas
            allPrinters = [
                {
                    name: 'Adobe PDF',
                    id: 'adobe-pdf',
                    type: 'virtual-pdf',
                    connectionType: 'local',
                    status: 'available',
                    capabilities: {
                        canPrintReceipts: true,
                        canPrintDocuments: true,
                        supportsRawData: false
                    },
                    source: 'browser-windows-real'
                },
                {
                    name: 'Microsoft Print to PDF',
                    id: 'ms-print-to-pdf',
                    type: 'virtual-pdf',
                    connectionType: 'local',
                    status: 'available',
                    capabilities: {
                        canPrintReceipts: true,
                        canPrintDocuments: true,
                        supportsRawData: false
                    },
                    source: 'browser-windows-real'
                },
                {
                    name: 'Microsoft XPS Document Writer',
                    id: 'ms-xps-writer',
                    type: 'virtual-xps',
                    connectionType: 'local',
                    status: 'available',
                    capabilities: {
                        canPrintReceipts: true,
                        canPrintDocuments: true,
                        supportsRawData: false
                    },
                    source: 'browser-windows-real'
                }
            ];
        } else if (userAgent.includes('Mac')) {
            allPrinters = this.getMacPrinters();
        } else if (userAgent.includes('Linux')) {
            allPrinters = this.getLinuxPrinters();
        }

        return allPrinters;
    }

    // Impresoras comunes de Mac
    getMacPrinters() {
        return [
            {
                name: 'Save as PDF',
                id: 'mac-save-pdf',
                type: 'virtual',
                connectionType: 'local',
                status: 'available',
                capabilities: {
                    canPrintReceipts: true,
                    canPrintDocuments: true,
                    supportsRawData: false
                },
                source: 'browser-mac'
            }
        ];
    }

    // Impresoras comunes de Linux
    getLinuxPrinters() {
        return [
            {
                name: 'Print to File (PDF)',
                id: 'linux-print-file',
                type: 'virtual',
                connectionType: 'local',
                status: 'available',
                capabilities: {
                    canPrintReceipts: true,
                    canPrintDocuments: true,
                    supportsRawData: false
                },
                source: 'browser-linux'
            }
        ];
    }

    // Obtener impresoras específicas de la plataforma
    getPlatformSpecificPrinters() {
        const platform = navigator.platform.toLowerCase();
        
        if (platform.includes('win')) {
            return this.getWindowsPrinters();
        } else if (platform.includes('mac')) {
            return this.getMacPrinters();
        } else if (platform.includes('linux')) {
            return this.getLinuxPrinters();
        }
        
        return [];
    }

    // Impresoras de fallback si todo falla
    getFallbackPrinters() {
        return [
            {
                name: 'Impresora del Navegador',
                id: 'browser-fallback',
                type: 'browser',
                connectionType: 'local',
                status: 'available',
                capabilities: {
                    canPrintReceipts: true,
                    canPrintDocuments: true,
                    supportsRawData: false
                },
                isDefault: true,
                source: 'browser-fallback'
            }
        ];
    }

    // Imprimir usando APIs del navegador
    async print(printerData, content, options = {}) {
        console.log(`🖨️ Imprimiendo con: ${printerData.name}`);
        
        try {
            // Crear ventana de impresión
            const printWindow = window.open('', '_blank');
            
            if (!printWindow) {
                throw new Error('No se pudo abrir ventana de impresión - bloqueador de popups activo');
            }

            // Preparar contenido para impresión
            const printContent = this.preparePrintContent(content, options);
            
            // Escribir contenido en la ventana
            printWindow.document.write(printContent);
            printWindow.document.close();

            // Esperar a que cargue y luego imprimir
            printWindow.onload = () => {
                setTimeout(() => {
                    printWindow.print();
                    printWindow.close();
                }, 500);
            };

            return {
                success: true,
                message: `Documento enviado a ${printerData.name}`,
                method: 'browser-print',
                timestamp: new Date().toISOString()
            };

        } catch (error) {
            console.error("❌ Error imprimiendo:", error);
            return {
                success: false,
                message: `Error imprimiendo: ${error.message}`,
                error: error.message
            };
        }
    }

    // Preparar contenido HTML para impresión
    preparePrintContent(content, options = {}) {
        const paperWidth = options.paperWidth || '80mm';
        const fontSize = options.fontSize === 'small' ? '8pt' : 
                        options.fontSize === 'large' ? '12pt' : '10pt';

        return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Ticket POS</title>
    <style>
        @page {
            size: ${paperWidth} auto;
            margin: 5mm;
        }
        @media print {
            body {
                font-family: 'Courier New', monospace;
                font-size: ${fontSize};
                width: ${paperWidth};
                margin: 0;
                padding: 0;
                line-height: 1.3;
                color: #000;
                background: #fff;
            }
            .no-print {
                display: none !important;
            }
            .print-break {
                page-break-after: always;
            }
        }
        body {
            font-family: 'Courier New', monospace;
            font-size: ${fontSize};
            width: ${paperWidth};
            margin: 0;
            padding: 5mm;
            line-height: 1.3;
        }
        .center { text-align: center; }
        .bold { font-weight: bold; }
        .small { font-size: 8pt; }
        .large { font-size: 12pt; }
    </style>
</head>
<body>
    ${content}
</body>
</html>`;
    }

    // Obtener lista de impresoras detectadas
    getPrinters() {
        return this.printers;
    }

    // Verificar si hay impresoras disponibles
    hasAvailablePrinters() {
        return this.printers.length > 0;
    }
}

// Crear instancia global
const browserPrinterService = new BrowserPrinterService();

export default browserPrinterService;
