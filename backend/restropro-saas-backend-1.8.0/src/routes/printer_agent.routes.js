const router = require("express").Router();
const { isAgentAuthenticated } = require("../middlewares/agent_auth.middleware");
const printerRoutingController = require("../controllers/printer_routing.controller");

// Rutas para el agente de impresión
// Obtener trabajos de impresión pendientes para el agente
router.get("/jobs/pending", [isAgentAuthenticated, printerRoutingController.getPendingPrintJobs]);

// Marcar trabajo de impresión como completado
// router.put("/jobs/:jobId/complete", [isAgentAuthenticated, printerRoutingController.markPrintJobCompleted]);

// Marcar trabajo de impresión como fallido
// router.put("/jobs/:jobId/failed", [isAgentAuthenticated, printerRoutingController.markPrintJobFailed]);

// Ruta para que el agente inicie el procesamiento de trabajos
// router.post("/jobs/process", [isAgentAuthenticated, printerRoutingController.processPrintJobs]);

module.exports = router;
