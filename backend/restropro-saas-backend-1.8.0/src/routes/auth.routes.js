const express = require("express");
const { signIn, signOut, getNewAccessToken, removeDeviceAccessToken, getDevices, signUp, stripeProductSubscriptionLookup, stripeWebhook, getSubscriptionDetails, cancelSubscription, forgotPassword, resetPassword } = require("../controllers/auth.controller");
const { isLoggedIn, isAuthenticated, hasRefreshToken, authorize } = require("../middlewares/auth.middleware");
const { CONFIG } = require("../config");

const router = express.Router();

router.post("/signin", signIn);
router.post("/signup", signUp);
router.post("/signout", isLoggedIn, isAuthenticated, signOut);
router.post("/refresh-token", hasRefreshToken, getNewAccessToken);
router.post("/remove-device", isLoggedIn, isAuthenticated, removeDeviceAccessToken);
router.get("/devices", isLoggedIn, isAuthenticated, getDevices);

router.post("/forgot-password", forgotPassword);
router.post("/reset-password/:token", resetPassword);

router.get("/subscription-details", isLoggedIn, isAuthenticated, authorize([]), getSubscriptionDetails);
router.post("/cancel-subscription", isLoggedIn, isAuthenticated, authorize([]), cancelSubscription);

router.post("/stripe-product-lookup", isLoggedIn, isAuthenticated, stripeProductSubscriptionLookup)
router.post("/stripe-webhook", stripeWebhook)

// Endpoint especial para autenticación del agente de impresión
router.post("/agent-signin", (req, res) => {
    try {
        const { username, password } = req.body;
        
        // Verificar credenciales del agente (sin base de datos)
        if (username === 'print_agent' && password === 'agent_password_2025') {
            return res.status(200).json({
                success: true,
                message: "Autenticación de agente exitosa",
                accessToken: CONFIG.AGENT_TOKEN
            });
        } else {
            return res.status(401).json({
                success: false,
                message: "Credenciales de agente inválidas"
            });
        }
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Error en autenticación de agente",
            error: error.message
        });
    }
});

// Endpoint de debug CON middleware de autenticación
router.get("/debug-cookies-auth", isLoggedIn, isAuthenticated, (req, res) => {
    try {
        console.log('=== DEBUG COOKIES CON MIDDLEWARE ===');
        console.log('Headers recibidos:', req.headers);
        console.log('Cookies parseadas:', req.cookies);
        console.log('Token en req:', req.token);
        console.log('Usuario en req:', req.user ? 'Usuario presente' : 'No hay usuario');
        
        const debugInfo = {
            headers: {
                cookie: req.headers.cookie,
                authorization: req.headers.authorization
            },
            cookies: req.cookies,
            hasAccessToken: !!req.cookies?.accessToken,
            hasRefreshToken: !!req.cookies?.refreshToken,
            tokenInReq: !!req.token,
            userInReq: !!req.user,
            tokenValue: req.token ? req.token.substring(0, 20) + '...' : null,
            userInfo: req.user ? {
                tenant_id: req.user.tenant_id,
                username: req.user.username,
                role: req.user.role
            } : null
        };
        
        return res.status(200).json({
            success: true,
            message: "Debug de cookies CON middleware completado",
            debug: debugInfo
        });
    } catch (error) {
        console.error('Error en debug de cookies con middleware:', error);
        return res.status(500).json({
            success: false,
            message: "Error en debug con middleware",
            error: error.message
        });
    }
});

// Endpoint de debug para verificar cookies y middleware
router.get("/debug-cookies", (req, res) => {
    try {
        console.log('=== DEBUG COOKIES MIDDLEWARE ===');
        console.log('Headers recibidos:', req.headers);
        console.log('Cookies parseadas:', req.cookies);
        console.log('Token en req (si existe):', req.token);
        console.log('Usuario en req (si existe):', req.user ? 'Usuario presente' : 'No hay usuario');
        
        const debugInfo = {
            headers: {
                cookie: req.headers.cookie,
                authorization: req.headers.authorization
            },
            cookies: req.cookies,
            hasAccessToken: !!req.cookies?.accessToken,
            hasRefreshToken: !!req.cookies?.refreshToken,
            tokenInReq: !!req.token,
            userInReq: !!req.user,
            accessTokenValue: req.cookies?.accessToken ? req.cookies.accessToken.substring(0, 20) + '...' : null,
            refreshTokenValue: req.cookies?.refreshToken ? req.cookies.refreshToken.substring(0, 20) + '...' : null
        };
        
        return res.status(200).json({
            success: true,
            message: "Debug de cookies completado",
            debug: debugInfo
        });
    } catch (error) {
        console.error('Error en debug de cookies:', error);
        return res.status(500).json({
            success: false,
            message: "Error en debug",
            error: error.message
        });
    }
});

// Endpoint para verificar estado de autenticación desde el frontend
router.get("/auth-status", (req, res) => {
    try {
        const hasAuthCookie = !!req.cookies?.restroprosaas__authenticated;
        const hasAccessToken = !!req.cookies?.accessToken;
        const hasRefreshToken = !!req.cookies?.refreshToken;
        
        const authStatus = {
            isAuthenticated: hasAuthCookie,
            hasAccessToken: hasAccessToken,
            hasRefreshToken: hasRefreshToken,
            authStatus: hasAuthCookie && hasAccessToken ? 'authenticated' : 'not_authenticated'
        };
        
        let error = { error: false, message: 'Usuario autenticado correctamente', action: 'authenticated' };
        
        if (!hasAuthCookie) {
            error = {
                error: true,
                message: 'Usuario no autenticado. Por favor, inicia sesión.',
                action: 'login_required'
            };
        } else if (!hasAccessToken) {
            error = {
                error: true,
                message: 'Token de acceso no encontrado. Por favor, inicia sesión nuevamente.',
                action: 'login_required'
            };
        }
        
        return res.status(200).json({
            success: true,
            authStatus,
            error
        });
    } catch (error) {
        console.error('Error verificando estado de autenticación:', error);
        return res.status(500).json({
            success: false,
            message: "Error verificando autenticación",
            error: error.message
        });
    }
});

module.exports = router;