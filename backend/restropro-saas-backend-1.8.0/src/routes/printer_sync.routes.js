const router = require("express").Router();
const { isLoggedIn, isAuthenticated, authorize } = require("../middlewares/auth.middleware");
const { SCOPES } = require("../config/user.config");
const {
    detectAllPrinters,
    syncPrinters,
    syncAllTenants,
    startAutoSync,
    stopAutoSync,
    getSyncStatus,
    testSync
} = require("../controllers/printer_sync.controller");

// Rutas para detección y sincronización de impresoras
// Detectar todas las impresoras disponibles en el sistema
router.get("/detect", isLoggedIn, isAuthenticated, authorize([SCOPES.SETTINGS]), detectAllPrinters);

// Sincronizar impresoras detectadas con la base de datos para el tenant actual
router.post("/sync", isLoggedIn, isAuthenticated, authorize([SCOPES.SETTINGS]), syncPrinters);

// Sincronizar impresoras para todos los tenants (solo superadmin)
router.post("/sync-all", isLoggedIn, isAuthenticated, authorize([SCOPES.SUPERADMIN]), syncAllTenants);

// Iniciar sincronización automática
router.post("/auto-sync/start", isLoggedIn, isAuthenticated, authorize([SCOPES.SETTINGS]), startAutoSync);

// Detener sincronización automática
router.post("/auto-sync/stop", isLoggedIn, isAuthenticated, authorize([SCOPES.SETTINGS]), stopAutoSync);

// Obtener estado de la sincronización automática
router.get("/auto-sync/status", isLoggedIn, isAuthenticated, authorize([SCOPES.SETTINGS]), getSyncStatus);

// Probar sincronización (para debugging)
router.post("/test", isLoggedIn, isAuthenticated, authorize([SCOPES.SETTINGS]), testSync);

module.exports = router;