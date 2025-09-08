const { getUserDB } = require("../services/user.service");
const { verifyToken } = require("../utils/jwt");
const { ROLES } = require("../config/user.config");
const { getAdminUserDB } = require("../services/superadmin.service");
const { CONFIG } = require("../config");

exports.isLoggedIn = (req, res, next) => {
    let token;

    // Obtener token desde cookie o cabecera Authorization de forma segura
    const cookieToken = req && req.cookies ? req.cookies.accessToken : undefined;
    const authHeader = req && req.headers ? req.headers.authorization : undefined;

    if (cookieToken) {
        token = cookieToken;
    } else if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
        const parts = authHeader.split(" ");
        token = parts.length > 1 ? parts[1] : undefined;
    }

    if(!token) {
        return res.status(401).json({
            success: false,
            message: req.__("login_again_to_access")
        });
    }
    req.token = token;
    next();
}

exports.isAuthenticated = (req, res, next) => {
    const accessToken = req.token;
    
    try {
        // Intentar verificar el token
        const decodedToken = verifyToken(accessToken);
        req.user = decodedToken;
        next();
    } catch (error) {
        console.error('Error de autenticación:', error.message);
        
        // Respuesta específica para errores de JWT
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({
                success: false,
                message: req.__("login_again_to_access"),
                error_type: 'token_invalid'
            });
        } else if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                success: false,
                message: req.__("session_expired"),
                error_type: 'token_expired'
            });
        }
        
        // Respuesta genérica para otros errores
        return res.status(401).json({
            success: false,
            message: req.__("operation_not_allowed")
        });
    }
}

exports.isSubscriptionActive = (req, res, next) => {
    const user = req.user;
    if(user.is_active == 1) {
        return next();
    } else {
        return res.status(402).json({
            success: false,
            message: req.__("subscription_cancelled_no_longer_charged")
        });
    }
};

exports.hasRefreshToken = (req, res, next) => {
    let token;

    if(req && req.cookies && req.cookies.refreshToken) {
        token = req.cookies.refreshToken;
    }

    if(!token) {
        return res.status(401).json({
            success: false,
            message: req.__("login_again_to_access")
        });
    }
    try {
        const decodedToken = verifyToken(token);
        req.user = decodedToken;

        next();
    } catch (error) {
        console.error(error);

        // IMPORTANTE: Configuración de cookies que cambia entre desarrollo y producción
        // En producción: sameSite='lax', secure=true (requiere HTTPS)
        // En desarrollo: sameSite='none', secure=false (permite HTTP)
        res.clearCookie('accessToken',{
            expires: new Date(Date.now() ),
            httpOnly: true,
            sameSite: process.env.NODE_ENV === "production" ? 'lax' : 'none', // CAMBIO PRODUCCIÓN
            secure: process.env.NODE_ENV === "production", // CAMBIO PRODUCCIÓN
            path: "/"
        });
        res.clearCookie('refreshToken', {
            expires: new Date(Date.now()),
            httpOnly: true,
            sameSite: process.env.NODE_ENV === "production" ? 'lax' : 'none', // CAMBIO PRODUCCIÓN
            secure: process.env.NODE_ENV === "production", // CAMBIO PRODUCCIÓN
            path: "/"
        }); 
        res.clearCookie('restroprosaas__authenticated', {
            expires: new Date(Date.now()),
            sameSite: process.env.NODE_ENV === "production" ? 'lax' : 'none', // CAMBIO PRODUCCIÓN
            secure: process.env.NODE_ENV === "production", // CAMBIO PRODUCCIÓN
            path: "/"
        });

        return res.status(401).json({
            success: false,
            message: req.__("operation_not_allowed")
        });
    }
}

exports.authorize = (requiredScopes) => {
    return async (req, res, next) => {
        try {
            const {username, scope: userScopes, tenant_id} = req.user;
        
            const user = await getUserDB(username, tenant_id);

            if(!user) {
                return res.status(401).json({
                    success: false, 
                    message: req.__("operation_not_allowed")
                });
            }

            if(user.role == ROLES.ADMIN) {
                return next();
            }

            if(user.scope != userScopes) {
                return res.status(403).json({
                    success: false, 
                    message: req.__("operation_not_allowed")
                });
            }

            const userScopesArr = user?.scope?.split(",")?.map(s=>s.trim());

            const isOperationAllowed = requiredScopes.some((scope)=>userScopesArr.includes(scope));

            if(!isOperationAllowed) {
                return res.status(403).json({
                    success: false, 
                    message: req.__("operation_not_allowed")
                });
            }
            next();

        } catch (error) {
            console.error(error);
            return res.status(500).json({
                success: false,
                message: req.__("something_went_wrong_try_later")
            });
        }
    };
}

exports.isSuperAdmin = async (req, res, next) => {
    try {
        const {username, role} = req.user;
    
        const user = await getAdminUserDB(username);

        if(!user) {
            return res.status(401).json({
                success: false, 
                message: req.__("operation_not_allowed")
            });
        }

        next();

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: req.__("something_went_wrong_try_later")
        });
    }
}