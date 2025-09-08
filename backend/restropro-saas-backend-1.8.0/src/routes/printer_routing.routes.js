const router = require("express").Router();
const { isLoggedIn, isAuthenticated } = require("../middlewares/auth.middleware");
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

// Rutas públicas para el agente de impresión (requieren tenant_id en query)
router.get("/agent/jobs/pending", getPendingPrintJobs);
router.put("/agent/jobs/:jobId/complete", markPrintJobCompleted);
router.put("/agent/jobs/:jobId/failed", markPrintJobFailed);

// Gestión de estaciones de impresión (requieren autenticación completa)
router.get("/stations", isLoggedIn, isAuthenticated, getPrinterStations);
router.post("/stations", isLoggedIn, isAuthenticated, createPrinterStation);
router.put("/stations/:stationId", isLoggedIn, isAuthenticated, updatePrinterStation);
router.delete("/stations/:stationId", isLoggedIn, isAuthenticated, deletePrinterStation);

// Gestión de asignaciones de categorías (requieren autenticación completa)
router.get("/assignments", isLoggedIn, isAuthenticated, getCategoryAssignments);
router.post("/assignments", isLoggedIn, isAuthenticated, setCategoryAssignment);
router.delete("/assignments/:categoryId", isLoggedIn, isAuthenticated, removeCategoryAssignment);

// Gestión de trabajos de impresión (requieren autenticación completa)
router.post("/jobs/create", isLoggedIn, isAuthenticated, createPrintJobsForOrder);
router.get("/jobs/pending", isLoggedIn, isAuthenticated, getPendingPrintJobs);
router.put("/jobs/:jobId/complete", isLoggedIn, isAuthenticated, markPrintJobCompleted);
router.put("/jobs/:jobId/failed", isLoggedIn, isAuthenticated, markPrintJobFailed);

module.exports = router;