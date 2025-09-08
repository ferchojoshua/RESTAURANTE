const { CONFIG } = require("../config/index")
const jsonwebtoken = require("jsonwebtoken");

exports.generateAccessToken = (payload) => {
    const token = jsonwebtoken.sign(payload, CONFIG.JWT_SECRET, {
        expiresIn: CONFIG.JWT_EXPIRY,
        issuer: CONFIG.FRONTEND_DOMAIN_COOKIE
    });
    return token;
};

exports.generateRefreshToken = (payload) => {
    const token = jsonwebtoken.sign(payload, CONFIG.JWT_SECRET, {
        expiresIn: CONFIG.JWT_EXPIRY_REFRESH,
        issuer: CONFIG.FRONTEND_DOMAIN_COOKIE
    });
    return token;
};

exports.verifyToken = (token) => {
    try {
        const decodedToken = jsonwebtoken.verify(token, CONFIG.JWT_SECRET, {issuer: CONFIG.FRONTEND_DOMAIN_COOKIE});
        return decodedToken;
    } catch (error) {
        console.error('JWT Verification Error:', error.message);
        // Intentar verificar sin validar el issuer como fallback
        if (error.message.includes('jwt issuer invalid')) {
            try {
                const decodedToken = jsonwebtoken.verify(token, CONFIG.JWT_SECRET);
                console.log('Token verificado sin validación de issuer');
                return decodedToken;
            } catch (fallbackError) {
                console.error('JWT Fallback Verification Error:', fallbackError.message);
                throw fallbackError;
            }
        }
        throw error;
    }
};