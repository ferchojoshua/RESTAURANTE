import ApiClient from "../helpers/ApiClient";
import { getAuthenticationError, checkAuthenticationStatus } from "../helpers/AuthStatus";

export async function getPrinterStations() {
    try {
        const response = await ApiClient.get("/api/v1/printer-routing/stations");
        console.log('📡 Respuesta getPrinterStations:', response);
        return response;
    } catch (error) {
        console.error('❌ Error en getPrinterStations:', error);
        
        // Verificar estado de autenticación en caso de error
        const authStatus = checkAuthenticationStatus();
        console.log('🔐 Estado de autenticación:', authStatus);
        
        // Devolver un objeto de respuesta para evitar errores no controlados
        if (error.response?.status === 401) {
            throw new Error('Error de autenticación - Por favor, inicia sesión nuevamente');
        } else if (error.response?.status === 403) {
            throw new Error('Sin permisos para acceder a las estaciones');
        } else if (error.response?.status >= 500) {
            throw new Error('Error del servidor al obtener estaciones');
        }
        throw error;
    }
}

// Función auxiliar para convertir claves de camelCase a snake_case en el frontend
const toSnakeCaseFrontend = (obj) => {
    if (obj === null || typeof obj !== 'object') {
        return obj;
    }

    if (Array.isArray(obj)) {
        return obj.map(toSnakeCaseFrontend);
    }

    return Object.keys(obj).reduce((acc, key) => {
        const snakeKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
        acc[snakeKey] = toSnakeCaseFrontend(obj[key]);
        return acc;
    }, {});
};

export async function createPrinterStation(stationData) {
    try {
        console.log("Creando estación:", stationData);
        const response = await ApiClient.post("/api/v1/printer-routing/stations", toSnakeCaseFrontend(stationData));
        return response;
    } catch (error) {
        console.error("Error al crear estación:", error);
        // Devolver un objeto de respuesta para evitar errores no controlados
        return {
            data: {
                success: false,
                message: error.response?.data?.message || "Error al crear estación"
            }
        };
    }
}

export async function updatePrinterStation(stationId, stationData) {
    try {
        console.log("Actualizando estación:", stationId, stationData);
        const response = await ApiClient.put(`/api/v1/printer-routing/stations/${stationId}`, toSnakeCaseFrontend(stationData));
        return response;
    } catch (error) {
        console.error("Error al actualizar estación:", error);
        // Devolver un objeto de respuesta para evitar errores no controlados
        return {
            data: {
                success: false,
                message: error.response?.data?.message || "Error al actualizar estación"
            }
        };
    }
}

export async function deletePrinterStation(stationId) {
    try {
        const response = await ApiClient.delete(`/api/v1/printer-routing/stations/${stationId}`);
        return response;
    } catch (error) {
        console.error('❌ Error al eliminar estación:', error);
        // Devolver un objeto de respuesta para evitar errores no controlados
        return {
            data: {
                success: false,
                message: error.response?.data?.message || "Error al eliminar estación"
            }
        };
    }
}

export async function getCategoryAssignments() {
    try {
        const response = await ApiClient.get("/api/v1/printer-routing/assignments");
        console.log('📡 Respuesta getCategoryAssignments:', response);
        return response;
    } catch (error) {
        console.error('❌ Error en getCategoryAssignments:', error);
        
        // Verificar estado de autenticación en caso de error
        const authStatus = checkAuthenticationStatus();
        console.log('🔐 Estado de autenticación:', authStatus);
        
        // Devolver un objeto de respuesta para evitar errores no controlados
        if (error.response?.status === 401) {
            throw new Error('Error de autenticación - Por favor, inicia sesión nuevamente');
        } else if (error.response?.status === 403) {
            throw new Error('Sin permisos para acceder a las asignaciones');
        } else if (error.response?.status >= 500) {
            throw new Error('Error del servidor al obtener asignaciones');
        }
        throw error;
    }
}

export async function setCategoryAssignment(categoryId, stationId, assignmentData) {
    try {
        const response = await ApiClient.post("/api/v1/printer-routing/assignments", {
            categoryId,
            stationId,
            assignmentData
        });
        return response;
    } catch (error) {
        throw error;
    }
}

export async function removeCategoryAssignment(categoryId) {
    try {
        const response = await ApiClient.delete(`/api/v1/printer-routing/assignments/${categoryId}`);
        return response;
    } catch (error) {
        throw error;
    }
}

export async function createPrintJobsForOrder(orderId) {
    try {
        const response = await ApiClient.post("/api/v1/printer-routing/jobs/create", {
            orderId
        });
        return response;
    } catch (error) {
        throw error;
    }
}

export async function getPendingPrintJobs(stationId = null) {
    try {
        const url = stationId 
            ? `/api/v1/printer-routing/jobs/pending?stationId=${stationId}`
            : "/api/v1/printer-routing/jobs/pending";
        const response = await ApiClient.get(url);
        return response;
    } catch (error) {
        throw error;
    }
}

export async function markPrintJobCompleted(jobId) {
    try {
        const response = await ApiClient.put(`/api/v1/printer-routing/jobs/${jobId}/complete`);
        return response;
    } catch (error) {
        throw error;
    }
}

export async function markPrintJobFailed(jobId, errorMessage) {
    try {
        const response = await ApiClient.put(`/api/v1/printer-routing/jobs/${jobId}/failed`, {
            errorMessage
        });
        return response;
    } catch (error) {
        throw error;
    }
}
