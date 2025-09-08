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
            const platformPrinters = await this.getAllPlatformPrinters();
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
                const windowsPrinters = await this.getExtendedWindowsPrinters();
                printers.push(...windowsPrinters);
            } else if (userAgent.includes('Mac')) {
                const macPrinters = await this.getMacPrinters();
                printers.push(...macPrinters);
            } else if (userAgent.includes('Linux')) {
                const linuxPrinters = await this.getLinuxPrinters();
                printers.push(...linuxPrinters);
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
                'http://localhost:3002' : 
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

    // Detectar impresoras reales de Windows usando APIs del sistema
    async getExtendedWindowsPrinters() {
        const printers = [];
        
        try {
            // Intentar obtener impresoras reales del sistema
            const realPrinters = await this.detectRealWindowsPrinters();
            printers.push(...realPrinters);
            
            console.log(`✅ Detectadas ${printers.length} impresoras reales de Windows`);
        } catch (error) {
            console.warn('⚠️ No se pudieron detectar impresoras reales de Windows:', error);
        }
        
        return printers;
    }
    
    // Detectar impresoras reales de Windows
    async detectRealWindowsPrinters() {
        try {
            // Usar la URL base configurada
            const baseURL = window.location.origin.includes('localhost') ? 
                'http://localhost:3002' : 
                'https://apilimonysal.yeradsystems.com';
            
            // Intentar primero el endpoint específico de Windows
            let response;
            try {
                response = await fetch(`${baseURL}/api/v1/usb-printer/detect/windows`, {
                    method: 'GET',
                    credentials: 'include',
                    headers: {
                        'Accept': 'application/json',
                        'Content-Type': 'application/json'
                    }
                });
            } catch (authError) {
                // Si falla la autenticación, usar la ruta de prueba
                response = await fetch(`${baseURL}/api/v1/usb-printer/test-detect/windows`);
            }
            
            const data = await response.json();
            
            if (data.success && data.printers) {
                return data.printers.map(printer => ({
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
                    source: 'backend-windows-real',
                    port: printer.port,
                    driver: printer.driver
                }));
            }
            return [];
        } catch (error) {
            console.error('Error detectando impresoras Windows:', error);
            return [];
        }
    }
    
    // Obtener impresoras de Windows desde el backend
    async getWindowsPrintersFromBackend() {
        try {
            const baseURL = window.location.origin.includes('localhost') ? 
                'http://localhost:3002' : 
                'https://apilimonysal.yeradsystems.com';
            
            const response = await fetch(`${baseURL}/api/v1/usb-printer/detect/windows`, {
                method: 'GET',
                credentials: 'include',
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                }
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.data) {
                    return data.data.map(printer => ({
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
                        source: 'backend-windows-real',
                        port: printer.port,
                        driver: printer.driver
                    }));
                }
            }
        } catch (error) {
            console.warn('⚠️ Error obteniendo impresoras desde backend:', error);
        }
        
        return [];
    }

    // Impresoras comunes de Windows (método original)
    async getWindowsPrinters() {
        const extendedPrinters = await this.getExtendedWindowsPrinters();
        return extendedPrinters.filter(p => p.type.includes('virtual') || p.type.includes('pdf'));
    }

    // Obtener TODAS las impresoras de todas las plataformas
    async getAllPlatformPrinters() {
        const userAgent = navigator.userAgent;
        let allPrinters = [];

        try {
            if (userAgent.includes('Windows')) {
                allPrinters = await this.getExtendedWindowsPrinters();
            } else if (userAgent.includes('Mac')) {
                allPrinters = await this.getMacPrinters();
            } else if (userAgent.includes('Linux')) {
                allPrinters = await this.getLinuxPrinters();
            }
        } catch (error) {
            console.warn('⚠️ Error obteniendo impresoras de plataforma:', error);
        }

        return allPrinters;
    }

    // Detectar impresoras reales de Mac
    async getMacPrinters() {
        const printers = [];
        
        try {
            // Intentar obtener impresoras reales del sistema Mac
            const realPrinters = await this.detectRealMacPrinters();
            printers.push(...realPrinters);
            
            console.log(`✅ Detectadas ${printers.length} impresoras reales de Mac`);
        } catch (error) {
            console.warn('⚠️ No se pudieron detectar impresoras reales de Mac:', error);
        }
        
        return printers;
    }
    
    // Detectar impresoras reales de Mac
    async detectRealMacPrinters() {
        try {
            // Usar la URL base configurada
            const baseURL = window.location.origin.includes('localhost') ? 
                'http://localhost:3002' : 
                'https://apilimonysal.yeradsystems.com';
            
            // Intentar primero el endpoint específico de Mac
            let response;
            try {
                response = await fetch(`${baseURL}/api/v1/usb-printer/detect/mac`, {
                    method: 'GET',
                    credentials: 'include',
                    headers: {
                        'Accept': 'application/json',
                        'Content-Type': 'application/json'
                    }
                });
            } catch (authError) {
                // Si falla la autenticación, usar la ruta de prueba
                response = await fetch(`${baseURL}/api/v1/usb-printer/test-detect/mac`);
            }
            
            const data = await response.json();
            
            if (data.success && data.printers) {
                return data.printers.map(printer => ({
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
                    source: 'backend-mac-real',
                    port: printer.port,
                    driver: printer.driver
                }));
            }
            return [];
        } catch (error) {
            console.error('Error detectando impresoras Mac:', error);
            return [];
        }
    }

    // Detectar impresoras reales de Linux
    async getLinuxPrinters() {
        const printers = [];
        
        try {
            // Intentar obtener impresoras reales del sistema Linux
            const realPrinters = await this.detectRealLinuxPrinters();
            printers.push(...realPrinters);
            
            console.log(`✅ Detectadas ${printers.length} impresoras reales de Linux`);
        } catch (error) {
            console.warn('⚠️ No se pudieron detectar impresoras reales de Linux:', error);
        }
        
        return printers;
    }
    
    // Detectar impresoras reales de Linux
    async detectRealLinuxPrinters() {
        try {
            // Usar la URL base configurada
            const baseURL = window.location.origin.includes('localhost') ? 
                'http://localhost:3002' : 
                'https://apilimonysal.yeradsystems.com';
            
            // Intentar primero el endpoint específico de Linux
            let response;
            try {
                response = await fetch(`${baseURL}/api/v1/usb-printer/detect/linux`, {
                    method: 'GET',
                    credentials: 'include',
                    headers: {
                        'Accept': 'application/json',
                        'Content-Type': 'application/json'
                    }
                });
            } catch (authError) {
                // Si falla la autenticación, usar la ruta de prueba
                response = await fetch(`${baseURL}/api/v1/usb-printer/test-detect/linux`);
            }
            
            const data = await response.json();
            
            if (data.success && data.printers) {
                return data.printers.map(printer => ({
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
                    source: 'backend-linux-real',
                    port: printer.port,
                    driver: printer.driver
                }));
            }
            return [];
        } catch (error) {
            console.error('Error detectando impresoras Linux:', error);
            return [];
        }
    }

    // Obtener impresoras específicas de la plataforma
    async getPlatformSpecificPrinters() {
        const platform = navigator.platform.toLowerCase();
        
        if (platform.includes('win')) {
            return await this.getWindowsPrinters();
        } else if (platform.includes('mac')) {
            return await this.getMacPrinters();
        } else if (platform.includes('linux')) {
            return await this.getLinuxPrinters();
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
