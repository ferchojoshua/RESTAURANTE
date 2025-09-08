import apiClient from './ApiClient';

// Cache para evitar múltiples llamadas simultáneas
let authStatusCache = null;
let lastCheckTime = 0;
const CACHE_DURATION = 5000; // 5 segundos

export function isUserAuthenticated() {
    const restroAuthenticated = document.cookie.includes("restroprosaas__authenticated=");
    return restroAuthenticated;
}

export async function checkAuthenticationStatusFromServer() {
    try {
        const response = await apiClient.get('/api/v1/auth/auth-status');
        if (response.data.success) {
            return {
                authStatus: response.data.authStatus,
                error: response.data.error
            };
        }
    } catch (error) {
        console.error('Error verificando estado de autenticación:', error);
        // Fallback a verificación local si el servidor no responde
        return {
            authStatus: checkAuthenticationStatusLocal(),
            error: getAuthenticationErrorLocal()
        };
    }
    
    // Fallback por defecto
    return {
        authStatus: checkAuthenticationStatusLocal(),
        error: getAuthenticationErrorLocal()
    };
}

export function checkAuthenticationStatus() {
    // Verificación local rápida para compatibilidad
    return checkAuthenticationStatusLocal();
}

function checkAuthenticationStatusLocal() {
    const isAuthenticated = isUserAuthenticated();
    const hasAccessToken = document.cookie.includes("accessToken=");
    const hasRefreshToken = document.cookie.includes("refreshToken=");
    
    return {
        isAuthenticated,
        hasAccessToken,
        hasRefreshToken,
        authStatus: isAuthenticated && hasAccessToken ? 'authenticated' : 'not_authenticated'
    };
}

export function getAuthenticationError() {
    return getAuthenticationErrorLocal();
}

function getAuthenticationErrorLocal() {
    const authStatus = checkAuthenticationStatusLocal();
    
    if (!authStatus.isAuthenticated) {
        return {
            error: true,
            message: 'Usuario no autenticado. Por favor, inicia sesión.',
            action: 'login_required'
        };
    }
    
    if (!authStatus.hasAccessToken) {
        return {
            error: true,
            message: 'Token de acceso no encontrado. Por favor, inicia sesión nuevamente.',
            action: 'login_required'
        };
    }
    
    return {
        error: false,
        message: 'Usuario autenticado correctamente',
        action: 'authenticated'
    };
}