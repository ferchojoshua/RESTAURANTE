#!/bin/bash

# Script para crear todos los archivos backend necesarios
# Ejecutar en el servidor: bash create_backend_files.sh

echo "🚀 Creando archivos backend para nuevas funcionalidades..."

# Crear directorios si no existen
mkdir -p /srv/restropro/backend/restropro-saas-backend-1.8.0/src/services
mkdir -p /srv/restropro/backend/restropro-saas-backend-1.8.0/src/controllers
mkdir -p /srv/restropro/backend/restropro-saas-backend-1.8.0/src/routes

echo "📁 Directorios creados"

# 1. CREAR SERVICIO DE CAJA REGISTRADORA
cat > /srv/restropro/backend/restropro-saas-backend-1.8.0/src/services/cash_register.service.js << 'EOF'
const { getMySqlPromiseConnection } = require("../config/mysql.db");

exports.getCurrentCashSessionDB = async (tenantId) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        const [sessions] = await conn.query(
            `SELECT id, user_id, opening_balance, status, opened_at, opening_notes, created_by
             FROM cash_register_sessions 
             WHERE tenant_id = ? AND status = 'open' 
             ORDER BY opened_at DESC LIMIT 1`,
            [tenantId]
        );
        
        return sessions.length > 0 ? sessions[0] : null;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.openCashRegisterDB = async (tenantId, userId, openingBalance, openingNotes, createdBy) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        await conn.beginTransaction();
        
        // Verificar que no haya una sesión abierta
        const [existingSession] = await conn.query(
            "SELECT id FROM cash_register_sessions WHERE tenant_id = ? AND status = 'open' LIMIT 1",
            [tenantId]
        );
        
        if (existingSession.length > 0) {
            throw new Error("Ya existe una sesión de caja abierta");
        }
        
        // Crear nueva sesión
        const [result] = await conn.query(
            `INSERT INTO cash_register_sessions 
             (tenant_id, user_id, opening_balance, opening_notes, created_by) 
             VALUES (?, ?, ?, ?, ?)`,
            [tenantId, userId, openingBalance, openingNotes, createdBy]
        );
        
        await conn.commit();
        return result.insertId;
    } catch (error) {
        await conn.rollback();
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.getSessionsHistoryDB = async (tenantId, limit, offset) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        const [sessions] = await conn.query(
            `SELECT id, user_id, opening_balance, closing_balance, expected_balance, 
                    difference, status, opened_at, closed_at, created_by, closed_by
             FROM cash_register_sessions 
             WHERE tenant_id = ? 
             ORDER BY opened_at DESC 
             LIMIT ? OFFSET ?`,
            [tenantId, limit, offset]
        );
        
        return sessions;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};
EOF

echo "💰 Servicio de caja registradora creado"

# 2. CREAR CONTROLADOR DE CAJA REGISTRADORA
cat > /srv/restropro/backend/restropro-saas-backend-1.8.0/src/controllers/cash_register.controller.js << 'EOF'
const {
    openCashRegisterDB,
    getCurrentCashSessionDB,
    getSessionsHistoryDB
} = require("../services/cash_register.service");

exports.openCashRegister = async (req, res) => {
    try {
        const { openingBalance, openingNotes } = req.body;
        const tenantId = req.user.tenant_id;
        const userId = req.user.id;
        const createdBy = req.user.name || req.user.email;

        const sessionId = await openCashRegisterDB(
            tenantId,
            userId,
            openingBalance || 0,
            openingNotes || '',
            createdBy
        );

        res.status(201).json({
            success: true,
            message: "Caja abierta exitosamente",
            data: { sessionId }
        });
    } catch (error) {
        console.error("Error opening cash register:", error);
        res.status(400).json({
            success: false,
            message: error.message || "Error al abrir la caja"
        });
    }
};

exports.getCurrentSession = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const session = await getCurrentCashSessionDB(tenantId);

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

// Funciones dummy para rutas que existen pero no implementamos aún
exports.closeCashRegister = (req, res) => res.json({success: true, message: "En desarrollo"});
exports.addCashTransaction = (req, res) => res.json({success: true, message: "En desarrollo"});
exports.getSessionReport = (req, res) => res.json({success: true, message: "En desarrollo"});
exports.calculateExpectedBalance = (req, res) => res.json({success: true, message: "En desarrollo"});
EOF

echo "🎮 Controlador de caja registradora creado"

# 3. CREAR RUTAS DE CAJA REGISTRADORA
cat > /srv/restropro/backend/restropro-saas-backend-1.8.0/src/routes/cash_register.routes.js << 'EOF'
const router = require("express").Router();
const { verifyToken } = require("../middlewares/auth.middleware");
const {
    openCashRegister,
    closeCashRegister,
    getCurrentSession,
    addCashTransaction,
    getSessionReport,
    getSessionsHistory,
    calculateExpectedBalance
} = require("../controllers/cash_register.controller");

// Todas las rutas requieren autenticación
router.use(verifyToken);

// Rutas principales
router.post("/open", openCashRegister);
router.post("/close", closeCashRegister);
router.get("/current", getCurrentSession);
router.post("/transaction", addCashTransaction);
router.get("/report/:sessionId", getSessionReport);
router.get("/history", getSessionsHistory);
router.get("/calculate/:sessionId", calculateExpectedBalance);

module.exports = router;
EOF

echo "🛣️ Rutas de caja registradora creadas"

# 4. CREAR ARCHIVOS DUMMY PARA SPLIT BILL Y PRINTER
cat > /srv/restropro/backend/restropro-saas-backend-1.8.0/src/services/split_bill.service.js << 'EOF'
// Servicio Split Bill - En desarrollo
exports.dummyFunction = () => true;
EOF

cat > /srv/restropro/backend/restropro-saas-backend-1.8.0/src/controllers/split_bill.controller.js << 'EOF'
// Controlador Split Bill - En desarrollo
exports.getOrderItemsForSplit = (req, res) => res.json({success: true, data: [], message: "En desarrollo"});
exports.createSplitBill = (req, res) => res.json({success: true, message: "En desarrollo"});
exports.getSplitBillsByOrder = (req, res) => res.json({success: true, data: [], message: "En desarrollo"});
exports.paySplitBill = (req, res) => res.json({success: true, message: "En desarrollo"});
exports.deleteSplitBill = (req, res) => res.json({success: true, message: "En desarrollo"});
exports.getSplitBillReport = (req, res) => res.json({success: true, message: "En desarrollo"});
EOF

cat > /srv/restropro/backend/restropro-saas-backend-1.8.0/src/routes/split_bill.routes.js << 'EOF'
const router = require("express").Router();
const { verifyToken } = require("../middlewares/auth.middleware");
const {
    getOrderItemsForSplit,
    createSplitBill,
    getSplitBillsByOrder,
    paySplitBill,
    deleteSplitBill,
    getSplitBillReport
} = require("../controllers/split_bill.controller");

router.use(verifyToken);
router.post("/order-items", getOrderItemsForSplit);
router.post("/create", createSplitBill);
router.post("/by-order", getSplitBillsByOrder);
router.post("/pay", paySplitBill);
router.delete("/:splitBillId", deleteSplitBill);
router.get("/report/:splitBillId", getSplitBillReport);

module.exports = router;
EOF

# Printer Routing
cat > /srv/restropro/backend/restropro-saas-backend-1.8.0/src/services/printer_routing.service.js << 'EOF'
// Servicio Printer Routing - En desarrollo
exports.dummyFunction = () => true;
EOF

cat > /srv/restropro/backend/restropro-saas-backend-1.8.0/src/controllers/printer_routing.controller.js << 'EOF'
// Controlador Printer Routing - En desarrollo
exports.getPrinterStations = (req, res) => res.json({success: true, data: [], message: "En desarrollo"});
exports.createPrinterStation = (req, res) => res.json({success: true, message: "En desarrollo"});
exports.updatePrinterStation = (req, res) => res.json({success: true, message: "En desarrollo"});
exports.deletePrinterStation = (req, res) => res.json({success: true, message: "En desarrollo"});
exports.getCategoryAssignments = (req, res) => res.json({success: true, data: [], message: "En desarrollo"});
exports.setCategoryAssignment = (req, res) => res.json({success: true, message: "En desarrollo"});
exports.removeCategoryAssignment = (req, res) => res.json({success: true, message: "En desarrollo"});
exports.createPrintJobsForOrder = (req, res) => res.json({success: true, message: "En desarrollo"});
exports.getPendingPrintJobs = (req, res) => res.json({success: true, data: [], message: "En desarrollo"});
exports.markPrintJobCompleted = (req, res) => res.json({success: true, message: "En desarrollo"});
exports.markPrintJobFailed = (req, res) => res.json({success: true, message: "En desarrollo"});
EOF

cat > /srv/restropro/backend/restropro-saas-backend-1.8.0/src/routes/printer_routing.routes.js << 'EOF'
const router = require("express").Router();
const { verifyToken } = require("../middlewares/auth.middleware");
const {
    getPrinterStations,
    createPrinterStation,
    updatePrinterStation,
    deletePrinterStation,
    getCategoryAssignments,
    setCategoryAssignment,
    removeCategoryAssignment,
    createPrintJobsForOrder,
    getPendingPrintJobs,
    markPrintJobCompleted,
    markPrintJobFailed
} = require("../controllers/printer_routing.controller");

router.use(verifyToken);
router.get("/stations", getPrinterStations);
router.post("/stations", createPrinterStation);
router.put("/stations/:stationId", updatePrinterStation);
router.delete("/stations/:stationId", deletePrinterStation);
router.get("/assignments", getCategoryAssignments);
router.post("/assignments", setCategoryAssignment);
router.delete("/assignments/:categoryId", removeCategoryAssignment);
router.post("/jobs/create", createPrintJobsForOrder);
router.get("/jobs/pending", getPendingPrintJobs);
router.put("/jobs/:jobId/complete", markPrintJobCompleted);
router.put("/jobs/:jobId/failed", markPrintJobFailed);

module.exports = router;
EOF

echo "📄 Archivos dummy creados para split bill y printer routing"

echo "✅ Todos los archivos backend han sido creados"
echo "🚀 Ahora puedes descomentar las líneas en app.js y reiniciar PM2"
echo ""
echo "Ejecutar en app.js:"
echo "1. Descomentar las 3 líneas de require de las rutas"
echo "2. Descomentar las 3 líneas de app.use de las rutas"
echo "3. pm2 restart restropro-api"
