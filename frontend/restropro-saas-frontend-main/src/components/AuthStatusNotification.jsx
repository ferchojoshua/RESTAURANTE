import React, { useState, useEffect } from 'react';
import { checkAuthenticationStatusFromServer, checkAuthenticationStatus, getAuthenticationError } from '../helpers/AuthStatus';
import { toast } from 'react-hot-toast';

const AuthStatusNotification = ({ onAuthStatusChange }) => {
    const [authStatus, setAuthStatus] = useState(null);
    const [showDetails, setShowDetails] = useState(false);

    useEffect(() => {
        checkAuth();
        // Verificar cada 30 segundos
        const interval = setInterval(checkAuth, 30000);
        return () => clearInterval(interval);
    }, []);

    const checkAuth = async () => {
        try {
            // Usar la nueva función que consulta al servidor
            const serverResult = await checkAuthenticationStatusFromServer();
            const status = serverResult.authStatus;
            const error = serverResult.error;
            
            setAuthStatus({ ...status, error });
            
            if (onAuthStatusChange) {
                onAuthStatusChange(status);
            }

            // Mostrar notificación si hay problemas de autenticación
            if (error.error && error.action === 'login_required') {
                toast.error(error.message, {
                    duration: 5000,
                    position: 'top-right',
                    id: 'auth-error' // Evitar duplicados
                });
            }
        } catch (err) {
            console.error('Error verificando autenticación:', err);
            // Fallback a verificación local
            const status = checkAuthenticationStatus();
            const error = getAuthenticationError();
            setAuthStatus({ ...status, error });
        }
    };

    const handleLoginRedirect = () => {
        window.location.href = '/login';
    };

    if (!authStatus || !authStatus.error.error) {
        return null;
    }

    return (
        <div className="fixed top-4 right-4 z-50 max-w-md">
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 shadow-lg">
                <div className="flex items-start">
                    <div className="flex-shrink-0">
                        <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                        </svg>
                    </div>
                    <div className="ml-3 flex-1">
                        <h3 className="text-sm font-medium text-red-800">
                            Problema de Autenticación
                        </h3>
                        <div className="mt-2 text-sm text-red-700">
                            <p>{authStatus.error.message}</p>
                        </div>
                        <div className="mt-3 flex space-x-2">
                            <button
                                onClick={handleLoginRedirect}
                                className="bg-red-600 text-white px-3 py-1 rounded text-sm hover:bg-red-700 transition-colors"
                            >
                                Iniciar Sesión
                            </button>
                            <button
                                onClick={() => setShowDetails(!showDetails)}
                                className="text-red-600 px-3 py-1 rounded text-sm hover:bg-red-100 transition-colors"
                            >
                                {showDetails ? 'Ocultar' : 'Ver'} Detalles
                            </button>
                        </div>
                        {showDetails && (
                            <div className="mt-3 p-2 bg-red-100 rounded text-xs text-red-800">
                                <p><strong>Estado:</strong> {authStatus.authStatus}</p>
                                <p><strong>Cookie autenticación:</strong> {authStatus.isAuthenticated ? '✅' : '❌'}</p>
                                <p><strong>Token acceso:</strong> {authStatus.hasAccessToken ? '✅' : '❌'}</p>
                                <p><strong>Token refresco:</strong> {authStatus.hasRefreshToken ? '✅' : '❌'}</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AuthStatusNotification;