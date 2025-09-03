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

// Aplicar middleware de autenticación
router.use(isLoggedIn);
router.use(isAuthenticated);

// Gestión de estaciones de impresión
router.get("/stations", getPrinterStations);
router.post("/stations", createPrinterStation);
router.put("/stations/:stationId", updatePrinterStation);
router.delete("/stations/:stationId", deletePrinterStation);

// Gestión de asignaciones de categorías
router.get("/assignments", getCategoryAssignments);
router.post("/assignments", setCategoryAssignment);
router.delete("/assignments/:categoryId", removeCategoryAssignment);

// Gestión de trabajos de impresión
router.post("/jobs/create", createPrintJobsForOrder);
router.get("/jobs/pending", getPendingPrintJobs);
router.put("/jobs/:jobId/complete", markPrintJobCompleted);
router.put("/jobs/:jobId/failed", markPrintJobFailed);

module.exports = router;