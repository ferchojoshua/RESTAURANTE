const { CONFIG } = require("../config");

exports.isAgentAuthenticated = (req, res, next) => {
    const agentToken = req.headers['x-agent-token'];

    if (!agentToken || agentToken !== CONFIG.AGENT_TOKEN) {
        console.warn("⚠️ Intento de acceso de agente fallido: Token de agente inválido o ausente");
        return res.status(401).json({
            success: false,
            message: req.__("agent.invalid_token") || "Token de agente inválido o ausente"
        });
    }
    
    // Asignar un tenant_id por defecto para el agente
    // Si se proporciona tenant_id en la consulta, usarlo; de lo contrario, usar 1 como valor predeterminado
    const tenantId = req.query.tenant_id || 1;
    req.user = { tenant_id: tenantId };
    next();
};
