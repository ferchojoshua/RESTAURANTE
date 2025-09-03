import ApiClient from "../helpers/ApiClient";
import useSWR from "swr";
import browserPrinterService from "../services/browserPrinter.service.js";

const fetcher = (url) => ApiClient.get(url).then(res => res.data);

// Detectar impresoras disponibles (NUEVA LÓGICA: Browser + Fallback Backend)
export async function detectUSBPrinters(forceRefresh = false) {
    try {
        console.log("🔍 Frontend: Detectando impresoras locales del navegador...");
        
        // PRIORIDAD 1: Detectar impresoras desde el navegador (PC local)
        const browserPrinters = await browserPrinterService.detectPrinters(forceRefresh);
        
        if (browserPrinters && browserPrinters.length > 0) {
            console.log("✅ Frontend: Impresoras detectadas desde el navegador:", browserPrinters.length);
            
            return {
                success: true,
                message: "Impresoras detectadas desde el navegador",
                printers: browserPrinters,
                count: browserPrinters.length,
                source: 'browser'
            };
        }

        // FALLBACK: Si no hay impresoras del navegador, intentar backend como respaldo
        console.log("⚠️ Frontend: No se detectaron impresoras del navegador, intentando backend...");
        return await detectUSBPrintersFromBackend();
        
    } catch (error) {
        console.error("❌ Frontend: Error detectando impresoras:", error);
        
        // Último recurso: devolver impresora por defecto
        return {
            success: true,
            message: "Usando impresora por defecto del sistema",
            printers: browserPrinterService.getFallbackPrinters(),
            count: 1,
            source: 'fallback'
        };
    }
}

// Función de fallback para detectar desde backend (código anterior)
async function detectUSBPrintersFromBackend() {
    try {
        console.log("🔍 Frontend: Detectando impresoras desde backend (fallback)...");
        
        const timestamp = Date.now();
        const detectUrl = `/api/v1/usb-printer/detect?t=${timestamp}`;
        
        let response;
        try {
            response = await ApiClient.get(detectUrl);
            console.log("🔍 Frontend: Respuesta del backend (con auth):", response);
        } catch (authError) {
            console.log("⚠️ Frontend: Error con autenticación, intentando ruta de prueba...", authError.message);
            response = await ApiClient.get(`/api/v1/usb-printer/test-detect?t=${timestamp}`);
            
            if (response.data?.data?.allPrinters) {
                response.data = {
                    success: true,
                    printers: response.data.data.allPrinters,
                    count: response.data.data.allPrinters.length
                };
            }
        }
        
        // Marcar que vienen del backend
        if (response.data?.printers) {
            response.data.printers = response.data.printers.map(p => ({
                ...p,
                source: 'backend'
            }));
        }
        
        return response.data;
    } catch (error) {
        console.error("❌ Frontend: Error con backend fallback:", error);
        throw error;
    }
}

// Obtener información de una impresora USB específica
export async function getUSBPrinterInfo(printerName) {
    try {
        const response = await ApiClient.get(`/api/v1/usb-printer/info/${encodeURIComponent(printerName)}`);
        return response.data;
    } catch (error) {
        throw error;
    }
}

// Imprimir usando el navegador (NUEVA LÓGICA)
export async function printToUSB(printerName, content, options = {}) {
    try {
        console.log("🖨️ Frontend: Iniciando impresión con:", printerName);
        console.log("🖨️ Frontend: Opciones:", options);
        
        // Buscar la impresora en las detectadas
        const printers = browserPrinterService.getPrinters();
        const selectedPrinter = printers.find(p => p.name === printerName || p.id === printerName);
        
        if (!selectedPrinter) {
            console.warn("⚠️ Impresora no encontrada, usando backend directamente");
            // FORZAR BACKEND incluso si no encuentra la impresora
            return await printToUSBBackend(printerName || 'POS-80', content, options);
        }
        
        // FORZAR BACKEND SIEMPRE - NO MÁS MODAL DEL NAVEGADOR
        console.log("🖨️ Frontend: FORZANDO impresión por backend (sin modal)...");
        console.log("🖨️ Frontend: Impresora seleccionada:", selectedPrinter.name);
        console.log("🖨️ Frontend: Tipo de impresora:", selectedPrinter.type);
        
        // SIEMPRE usar el backend - NUNCA el navegador
        return await printToUSBBackend(selectedPrinter.name, content, options);
        
    } catch (error) {
        console.error("❌ Error de impresión:", error);
        return {
            success: false,
            message: error.message || "Error desconocido en la impresión",
            error: error.message
        };
    }
}

// Función de fallback para impresión via backend
async function printToUSBBackend(printerName, content, options = {}) {
    try {
        console.log("🖨️ Frontend: Enviando solicitud de impresión al backend:", printerName);
        
        // Intentar primero la ruta con autenticación
        let response;
        try {
            response = await ApiClient.post("/api/v1/usb-printer/print", {
                printerName,
                content,
                options
            });
            console.log("🖨️ Frontend: Respuesta del backend (con auth):", response.data);
        } catch (authError) {
            console.log("⚠️ Frontend: Error con autenticación, intentando ruta de prueba...", authError.message);
            
            // Si falla la autenticación, usar la ruta de prueba
            response = await ApiClient.post("/api/v1/usb-printer/test-print", {
            printerName,
            content,
            options
        });
            console.log("🖨️ Frontend: Respuesta del backend (test):", response.data);
        }
        
        return response.data;
    } catch (error) {
        console.error("❌ Error de impresión backend:", error);
        return {
            success: false,
            message: error.message || "Error desconocido en la impresión del backend",
            error: error.message
        };
    }
}

// Listar todas las impresoras (USB + Red)
export async function listAllPrinters() {
    try {
        console.log("🔍 Frontend: Listando todas las impresoras...");
        
        // Intentar primero la ruta con autenticación
        let response;
        try {
            response = await ApiClient.get("/api/v1/usb-printer/list");
            console.log("🔍 Frontend: Lista con auth:", response);
        } catch (authError) {
            console.log("⚠️ Frontend: Error con autenticación, intentando ruta de prueba...");
            // Si falla, intentar la ruta de prueba sin autenticación
            response = await ApiClient.get("/api/v1/usb-printer/test-list");
            console.log("🔍 Frontend: Lista con test:", response);
        }
        
        return response.data;
    } catch (error) {
        console.error("❌ Frontend: Error listando impresoras:", error);
        throw error;
    }
}

// Hook para usar impresoras USB
export function useUSBPrinters() {
    // Usar la función mejorada en lugar del fetcher simple
    const fetchPrinters = async () => {
        try {
            return await listAllPrinters();
        } catch (error) {
            console.error("❌ Hook: Error obteniendo impresoras:", error);
            return { printers: [], stats: {} };
        }
    };
    
    const { data, error, isLoading, mutate } = useSWR('/usb-printers', fetchPrinters);
    
    return {
        printers: data?.printers || [],
        usbCount: data?.stats?.usbCount || 0,
        networkCount: data?.stats?.networkCount || 0,
        totalCount: data?.stats?.totalCount || 0,
        error,
        isLoading,
        mutate
    };
}
