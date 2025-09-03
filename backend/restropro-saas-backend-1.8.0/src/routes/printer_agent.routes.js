const router = require("express").Router();
const { isAgentAuthenticated } = require("../middlewares/auth.middleware");
const {
    getPendingPrintJobs,
    markPrintJobCompleted,
    markPrintJobFailed,
    processPendingPrintJobs // Nueva función para que el agente inicie el procesamiento
} = require("../controllers/printer_routing.controller");

// Aplicar middleware de autenticación del agente
router.use(isAgentAuthenticated);

// Rutas para el agente de impresión
// Obtener trabajos de impresión pendientes para el agente
router.get("/jobs/pending", getPendingPrintJobs);

// Marcar trabajo de impresión como completado
router.put("/jobs/:jobId/complete", markPrintJobCompleted);

// Marcar trabajo de impresión como fallido
router.put("/jobs/:jobId/failed", markPrintJobFailed);

// Ruta para que el agente inicie el procesamiento de trabajos (endpoint de conveniencia)
router.post("/jobs/process", processPendingPrintJobs);

module.exports = router;
