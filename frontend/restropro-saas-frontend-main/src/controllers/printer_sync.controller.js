import ApiClient from "../helpers/ApiClient";
import { toast } from "react-hot-toast";
import { getAuthenticationError, checkAuthenticationStatus } from "../helpers/AuthStatus";

// Detectar todas las impresoras disponibles en el sistema
export async function detectAllPrinters() {
    try {
        const response = await ApiClient.get("/api/v1/printer-sync/detect");
        return response.data;
    } catch (error) {
        console.error("Error detectando impresoras:", error);
        
        // Verificar estado de autenticación en caso de error
        const authStatus = checkAuthenticationStatus();
        console.log('🔐 Estado de autenticación:', authStatus);
        
        if (error.response?.status === 401) {
            throw new Error('Error de autenticación - Por favor, inicia sesión nuevamente');
        }
        throw error;
    }
}

// Sincronizar impresoras detectadas con la base de datos
export async function syncPrinters() {
    try {
        const response = await ApiClient.post("/api/v1/printer-sync/sync");
        return response.data;
    } catch (error) {
        console.error("Error sincronizando impresoras:", error);
        
        // Verificar estado de autenticación en caso de error
        const authStatus = checkAuthenticationStatus();
        console.log('🔐 Estado de autenticación:', authStatus);
        
        if (error.response?.status === 401) {
            throw new Error('Error de autenticación - Por favor, inicia sesión nuevamente');
        }
        throw error;
    }
}

// Sincronizar impresoras para todos los tenants (solo superadmin)
export async function syncAllTenants() {
    try {
        const response = await ApiClient.post("/api/v1/printer-sync/sync-all");
        return response.data;
    } catch (error) {
        console.error("Error sincronizando todos los tenants:", error);
        throw error;
    }
}

// Iniciar sincronización automática
export async function startAutoSync(intervalMinutes = 30) {
    try {
        const response = await ApiClient.post("/api/v1/printer-sync/auto-sync/start", {
            intervalMinutes
        });
        return response.data;
    } catch (error) {
        console.error("Error iniciando sincronización automática:", error);
        throw error;
    }
}

// Detener sincronización automática
export async function stopAutoSync() {
    try {
        const response = await ApiClient.post("/api/v1/printer-sync/auto-sync/stop");
        return response.data;
    } catch (error) {
        console.error("Error deteniendo sincronización automática:", error);
        throw error;
    }
}

// Obtener estado de la sincronización automática
export async function getSyncStatus() {
    try {
        const response = await ApiClient.get("/api/v1/printer-sync/auto-sync/status");
        return response.data;
    } catch (error) {
        console.error("Error obteniendo estado de sincronización:", error);
        throw error;
    }
}

// Probar sincronización (para debugging)
export async function testSync() {
    try {
        const response = await ApiClient.post("/api/v1/printer-sync/test");
        return response.data;
    } catch (error) {
        console.error("Error en prueba de sincronización:", error);
        throw error;
    }
}

// Función helper para manejar sincronización con feedback visual
export async function handleSyncWithToast() {
    const toastId = toast.loading("Sincronizando impresoras...");
    
    try {
        const result = await syncPrinters();
        
        toast.success(
            `Sincronización completada: ${result.created || 0} creadas, ${result.updated || 0} actualizadas`,
            { id: toastId }
        );
        
        return result;
    } catch (error) {
        toast.error(
            `Error en sincronización: ${error.response?.data?.message || error.message}`,
            { id: toastId }
        );
        throw error;
    }
}

// Función helper para manejar auto-sync con feedback visual
export async function handleAutoSyncToggle(isEnabled, intervalMinutes = 30) {
    const toastId = toast.loading(
        isEnabled ? "Iniciando sincronización automática..." : "Deteniendo sincronización automática..."
    );
    
    try {
        const result = isEnabled 
            ? await startAutoSync(intervalMinutes)
            : await stopAutoSync();
        
        toast.success(
            isEnabled 
                ? `Sincronización automática iniciada (cada ${intervalMinutes} minutos)`
                : "Sincronización automática detenida",
            { id: toastId }
        );
        
        return result;
    } catch (error) {
        toast.error(
            `Error: ${error.response?.data?.message || error.message}`,
            { id: toastId }
        );
        throw error;
    }
}