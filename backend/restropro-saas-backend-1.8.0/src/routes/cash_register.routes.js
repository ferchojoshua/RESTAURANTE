const router = require("express").Router();
const { isLoggedIn, isAuthenticated, authorize } = require("../middlewares/auth.middleware");
const { SCOPES } = require("../config/user.config");
const {
    openCashRegister,
    closeCashRegister,
    getCurrentSession,
    addCashTransaction,
    getSessionReport,
    getSessionsHistory,
    calculateExpectedBalance,
    forceCloseOrphanSessions,
    closeDayAll
} = require("../controllers/cash_register.controller");

// Todas las rutas requieren autenticación
router.use(isLoggedIn);
router.use(isAuthenticated);

// Apertura de caja - Solo cajeros y admins
router.post("/open", authorize([SCOPES.CASHIER, SCOPES.POS_PAYMENT]), openCashRegister);

// Cierre de caja - Solo cajeros y admins
router.post("/close", authorize([SCOPES.CASHIER, SCOPES.POS_PAYMENT]), closeCashRegister);

// Obtener sesión actual - Solo cajeros
router.get("/current", authorize([SCOPES.CASHIER, SCOPES.POS_PAYMENT]), getCurrentSession);

// Agregar transacción manual - Solo cajeros
router.post("/transaction", authorize([SCOPES.CASHIER, SCOPES.POS_PAYMENT]), addCashTransaction);

// Obtener reporte de sesión específica - Solo cajeros
router.get("/report/:sessionId", authorize([SCOPES.CASHIER, SCOPES.POS_PAYMENT]), getSessionReport);

// Historial de sesiones - Solo cajeros
router.get("/history", authorize([SCOPES.CASHIER, SCOPES.POS_PAYMENT]), getSessionsHistory);

// Calcular balance esperado - Solo cajeros
router.get("/calculate/:sessionId", authorize([SCOPES.CASHIER, SCOPES.POS_PAYMENT]), calculateExpectedBalance);

// 🚨 EMERGENCIA: Cerrar sesiones huérfanas (solo admins)
router.post("/force-close-orphans", authorize([SCOPES.ADMIN]), forceCloseOrphanSessions);

// Cierre de día - cerrar todas las sesiones abiertas - Solo cajeros y admins
router.post("/close-day", authorize([SCOPES.CASHIER, SCOPES.POS_PAYMENT]), closeDayAll);

module.exports = router;