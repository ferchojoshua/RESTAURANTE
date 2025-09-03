const {
    openCashRegisterDB,
    closeCashRegisterDB,
    getCurrentCashSessionDB,
    addCashTransactionDB,
    getSessionReportDB,
    getSessionsHistoryDB,
    calculateExpectedBalanceDB,
    closeDayAllSessionsDB
} = require("../services/cash_register.service");

exports.openCashRegister = async (req, res) => {
    try {
        const { openingBalance, openingNotes } = req.body;
        const tenantId = req.user.tenant_id;
        const username = req.user.username;
        const createdBy = req.user.name || req.user.email || req.user.username;

        // Generar un ID numérico simple basado en el username para user_id
        const userId = username === 'admin@local.test' ? 1 : 
                      Math.abs(username.split('').reduce((a, b) => {
                          a = ((a << 5) - a) + b.charCodeAt(0);
                          return a & a;
                      }, 0)) % 1000 + 1;

        console.log(`🔓 ABRIENDO CAJA - Tenant: ${tenantId}, Username: ${username}, User ID: ${userId}, Usuario: ${createdBy}, Balance: ${openingBalance}`);

        const sessionId = await openCashRegisterDB(
            tenantId,
            userId, // Usar ID numérico generado
            openingBalance || 0,
            openingNotes || '',
            createdBy
        );

        console.log(`✅ CAJA ABIERTA - Session ID: ${sessionId}`);

        res.status(201).json({
            success: true,
            message: "Caja abierta exitosamente",
            data: { sessionId }
        });
    } catch (error) {
        console.error("❌ ERROR ABRIENDO CAJA:", error);
        res.status(400).json({
            success: false,
            message: error.message || "Error al abrir la caja"
        });
    }
};

exports.closeCashRegister = async (req, res) => {
    try {
        const { sessionId, closingBalance, expectedBalance, denominations, closingNotes } = req.body;
        const tenantId = req.user.tenant_id;
        const closedBy = req.user.name || req.user.email;

        console.log('🔒 CERRAR CAJA - Datos recibidos:');
        console.log('  - tenantId:', tenantId);
        console.log('  - sessionId:', sessionId);
        console.log('  - closingBalance:', closingBalance);
        console.log('  - expectedBalance:', expectedBalance);
        console.log('  - closedBy:', closedBy);

        if (!sessionId) {
            return res.status(400).json({
                success: false,
                message: "ID de sesión requerido"
            });
        }

        await closeCashRegisterDB(
            tenantId,
            sessionId,
            closingBalance,
            expectedBalance,
            denominations || [],
            closingNotes || '',
            closedBy
        );

        res.status(200).json({
            success: true,
            message: "Caja cerrada exitosamente"
        });
    } catch (error) {
        console.error("Error closing cash register:", error);
        res.status(400).json({
            success: false,
            message: error.message || "Error al cerrar la caja"
        });
    }
};

exports.getCurrentSession = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const username = req.user.username;
        const session = await getCurrentCashSessionDB(tenantId, username);

        console.log(`🏦 BACKEND - Sesión actual para tenant ${tenantId}, usuario ${username}:`, session);

        if (!session) {
            return res.status(404).json({
                success: false,
                message: "No hay sesión de caja activa",
                data: { session: null }
            });
        }

        res.status(200).json({
            success: true,
            data: session
        });
    } catch (error) {
        console.error("Error getting current session:", error);
        res.status(500).json({
            success: false,
            message: "Error al obtener la sesión actual"
        });
    }
};

exports.addCashTransaction = async (req, res) => {
    try {
        const { sessionId, transactionType, amount, paymentMethod, description } = req.body;
        const tenantId = req.user.tenant_id;
        const createdBy = req.user.name || req.user.email;

        const transactionId = await addCashTransactionDB(
            sessionId,
            tenantId,
            transactionType,
            amount,
            paymentMethod,
            null, // invoiceId
            null, // orderId
            description,
            createdBy
        );

        res.status(201).json({
            success: true,
            message: "Transacción agregada exitosamente",
            data: { transactionId }
        });
    } catch (error) {
        console.error("Error adding cash transaction:", error);
        res.status(400).json({
            success: false,
            message: error.message || "Error al agregar la transacción"
        });
    }
};

exports.getSessionReport = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const tenantId = req.user.tenant_id;

        const report = await getSessionReportDB(tenantId, sessionId);

        res.status(200).json({
            success: true,
            data: report
        });
    } catch (error) {
        console.error("Error getting session report:", error);
        res.status(500).json({
            success: false,
            message: "Error al obtener el reporte de la sesión"
        });
    }
};

exports.getSessionsHistory = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const { limit = 20, offset = 0 } = req.query;

        const history = await getSessionsHistoryDB(tenantId, parseInt(limit), parseInt(offset));

        res.status(200).json({
            success: true,
            data: history
        });
    } catch (error) {
        console.error("Error getting sessions history:", error);
        res.status(500).json({
            success: false,
            message: "Error al obtener el historial de sesiones"
        });
    }
};

exports.closeDayAll = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const closedBy = req.user.name || req.user.email || req.user.username;
        const { closingNotes } = req.body;

        console.log('🌅 CIERRE DE DÍA - Iniciando para tenant:', tenantId);

        const result = await closeDayAllSessionsDB(tenantId, closedBy, closingNotes);

        res.status(200).json({
            success: true,
            message: `Cierre de día completado. ${result.closedSessions} sesiones cerradas.`,
            data: result
        });
    } catch (error) {
        console.error("Error closing day:", error);
        res.status(500).json({
            success: false,
            message: error.message || "Error al realizar el cierre de día"
        });
    }
};

exports.calculateExpectedBalance = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const tenantId = req.user.tenant_id;
        
        const expectedBalance = await calculateExpectedBalanceDB(tenantId, sessionId);
        
        res.status(200).json({
            success: true,
            data: { expectedBalance }
        });
    } catch (error) {
        console.error("Error calculating expected balance:", error);
        res.status(500).json({
            success: false,
            message: "Error al calcular el balance esperado"
        });
    }
};

// 🚨 FUNCIÓN DE EMERGENCIA: Forzar cierre de sesiones huérfanas
exports.forceCloseOrphanSessions = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const closedBy = req.user.name || req.user.email || req.user.username;
        
        const { getMySqlPromiseConnection } = require("../config/mysql.db");
        const conn = await getMySqlPromiseConnection();
        
        try {
            // Buscar sesiones abiertas huérfanas (más de 24 horas)
            const [orphanSessions] = await conn.query(
                `SELECT id, opening_balance, opened_at, created_by 
                 FROM cash_register_sessions 
                 WHERE tenant_id = ? AND status = 'open' 
                 AND opened_at < DATE_SUB(NOW(), INTERVAL 24 HOUR)`,
                [tenantId]
            );
            
            if (orphanSessions.length === 0) {
                return res.status(200).json({
                    success: true,
                    message: "No hay sesiones huérfanas para cerrar",
                    data: { closedSessions: 0 }
                });
            }
            
            // Cerrar sesiones huérfanas
            await conn.query(
                `UPDATE cash_register_sessions 
                 SET status = 'closed', closed_at = NOW(), 
                     closing_balance = opening_balance, 
                     expected_balance = opening_balance,
                     difference = 0,
                     closing_notes = 'Cerrada automáticamente por sesión huérfana',
                     closed_by = ?
                 WHERE tenant_id = ? AND status = 'open' 
                 AND opened_at < DATE_SUB(NOW(), INTERVAL 24 HOUR)`,
                [closedBy, tenantId]
            );
            
            console.log(`🧹 LIMPIEZA: ${orphanSessions.length} sesiones huérfanas cerradas para tenant ${tenantId}`);
            
            res.status(200).json({
                success: true,
                message: `${orphanSessions.length} sesiones huérfanas cerradas exitosamente`,
                data: { closedSessions: orphanSessions.length }
            });
            
        } finally {
            conn.release();
        }
    } catch (error) {
        console.error("Error closing orphan sessions:", error);
        res.status(500).json({
            success: false,
            message: "Error al cerrar sesiones huérfanas"
        });
    }
};