const { getUserDB } = require("../services/user.service");
const { verifyToken } = require("../utils/jwt");
const { ROLES } = require("../config/user.config");
const { getAdminUserDB } = require("../services/superadmin.service");
const { CONFIG } = require("../config");

exports.isLoggedIn = (req, res, next) => {
    let token;

    if(req.cookies.accessToken || 
        (req.headers.authorization && req.headers.authorization.startsWith('Bearer'))
    ) {
        token = req.cookies.accessToken || req.headers.authorization.split(" ")[1];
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
        const decodedToken = verifyToken(accessToken);
        req.user = decodedToken;
        next();
    } catch (error) {
        console.error(error);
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

    if(req.cookies.refreshToken) {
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

        res.clearCookie('accessToken',{
            expires: new Date(Date.now() ),
            httpOnly: true,
            domain: CONFIG.FRONTEND_DOMAIN_COOKIE,
            sameSite: false,
            secure: process.env.NODE_ENV == "production",
            path: "/"
        });
        res.clearCookie('refreshToken', {
            expires: new Date(Date.now()),
            httpOnly: true,
            domain: CONFIG.FRONTEND_DOMAIN_COOKIE,
            sameSite: false,
            secure: process.env.NODE_ENV == "production",
            path: "/"
        }); 
        res.clearCookie('restroprosaas__authenticated', {
            expires: new Date(Date.now()),
            domain: CONFIG.FRONTEND_DOMAIN_COOKIE,
            sameSite: false,
            secure: process.env.NODE_ENV == "production",
            path: "/"
        });

        return res.status(401).json({
            success: false,
            message: req.__("operation_not_allowed")
        });
    }
} 

exports.isAgentAuthenticated = (req, res, next) => {
    const agentToken = req.headers['x-agent-token'];

    if (!agentToken || agentToken !== CONFIG.AGENT_TOKEN) {
        console.warn("⚠️ Intento de acceso de agente fallido: Token de agente inválido o ausente");
        return res.status(401).json({
            success: false,
            message: req.__("agent.invalid_token") || "Token de agente inválido o ausente"
        });
    }
    // Si el token es válido, se asume un tenant_id fijo para el agente o se extrae de otra forma si es necesario
    // Por ahora, asumimos que el AGENT_TOKEN es para un tenant_id fijo o se manejará por la configuración del agente.
    // Para pruebas, se puede establecer un req.user.tenant_id = 1; o similar
    // req.user = { tenant_id: 1 }; // Ejemplo: Asignar un tenant_id por defecto para el agente
    next();
};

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

            // let isOperationAllowed = false;

            // for (const requiredScope of requiredScopes) {
            //     const isAllowed = userScopesArr.includes(requiredScope);
            //     if(isAllowed) {
            //         isOperationAllowed = true;
            //         break;
            //     }
            // }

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