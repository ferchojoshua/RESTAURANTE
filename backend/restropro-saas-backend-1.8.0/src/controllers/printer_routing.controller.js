const {
    getPrinterStationsDB,
    createPrinterStationDB,
    updatePrinterStationDB,
    deletePrinterStationDB,
    getCategoryAssignmentsDB,
    setCategoryAssignmentDB,
    removeCategoryAssignmentDB,
    createPrintJobsForOrderDB,
    getPendingPrintJobsDB,
    markPrintJobCompletedDB,
    markPrintJobFailedDB,
  } = require("../services/printer_routing.service");


// =============================================
// Funciones exportadas
// =============================================

// Obtener trabajos pendientes
exports.getPendingPrintJobs = async (req, res) => {
    try {
        const jobs = await getPendingPrintJobsDB(req.user.tenant_id);
        res.json({ success: true, jobs });
    } catch (error) {
        console.error("Error en getPendingPrintJobs:", error);
        res.status(500).json({ success: false, message: "Error obteniendo trabajos pendientes" });
    }
};

// Marcar trabajo como completado
exports.markPrintJobCompleted = async (req, res) => {
    try {
        const { jobId } = req.params;
        await markPrintJobCompletedDB(req.user.tenant_id, jobId);
        res.json({ success: true, message: "Trabajo completado" });
    } catch (error) {
        console.error("Error en markPrintJobCompleted:", error);
        res.status(500).json({ success: false, message: "Error marcando trabajo completado" });
    }
};

// Marcar trabajo como fallido
exports.markPrintJobFailed = async (req, res) => {
    try {
        const { jobId } = req.params;
        await markPrintJobFailedDB(req.user.tenant_id, jobId);
        res.json({ success: true, message: "Trabajo marcado como fallido" });
    } catch (error) {
        console.error("Error en markPrintJobFailed:", error);
        res.status(500).json({ success: false, message: "Error marcando trabajo como fallido" });
    }
};

// Procesar trabajos pendientes (función del controlador, no del service)
exports.processPrintJobs = async (req, res) => {
    try {
        const jobs = await getPendingPrintJobsDB(req.user.tenant_id);
        res.json({ success: true, message: "Trabajos pendientes obtenidos", jobs });
    } catch (error) {
        console.error("Error en processPrintJobs:", error);
        res.status(500).json({ success: false, message: "Error procesando trabajos pendientes" });
    }
};

// Obtener estaciones de impresión
exports.getPrinterStations = async (req, res) => {
    try {
        const stations = await getPrinterStationsDB(req.user.tenant_id);
        res.json({ success: true, stations });
    } catch (error) {
        console.error("Error en getPrinterStations:", error);
        res.status(500).json({ success: false, message: "Error obteniendo estaciones" });
    }
};

exports.createPrinterStation = async (req, res) => {
    try {
        const stationId = await createPrinterStationDB(req.user.tenant_id, req.body);
        res.json({ success: true, message: "Estación creada", stationId });
    } catch (error) {
        console.error("Error en createPrinterStation:", error);
        res.status(500).json({ success: false, message: "Error creando estación" });
    }
};

exports.updatePrinterStation = async (req, res) => {
    try {
        const { stationId } = req.params;
        const updated = await updatePrinterStationDB(req.user.tenant_id, stationId, req.body);
        if (updated) {
            res.json({ success: true, message: "Estación actualizada" });
        } else {
            res.status(404).json({ success: false, message: "Estación no encontrada" });
        }
    } catch (error) {
        console.error("Error en updatePrinterStation:", error);
        res.status(500).json({ success: false, message: "Error actualizando estación" });
    }
};

exports.deletePrinterStation = async (req, res) => {
    try {
        const { stationId } = req.params;
        const deleted = await deletePrinterStationDB(req.user.tenant_id, stationId);
        if (deleted) {
            res.json({ success: true, message: "Estación eliminada" });
        } else {
            res.status(404).json({ success: false, message: "Estación no encontrada" });
        }
    } catch (error) {
        console.error("Error en deletePrinterStation:", error);
        res.status(500).json({ success: false, message: "Error eliminando estación" });
    }
};

// Obtener asignaciones de categorías
exports.getCategoryAssignments = async (req, res) => {
    try {
        const assignments = await getCategoryAssignmentsDB(req.user.tenant_id);
        res.json({ success: true, assignments });
    } catch (error) {
        console.error("Error en getCategoryAssignments:", error);
        res.status(500).json({ success: false, message: "Error obteniendo asignaciones" });
    }
};

exports.setCategoryAssignment = async (req, res) => {
    try {
        const { categoryId, stationId } = req.body;
        await setCategoryAssignmentDB(req.user.tenant_id, categoryId, stationId);
        res.json({ success: true, message: "Asignación creada" });
    } catch (error) {
        console.error("Error en setCategoryAssignment:", error);
        res.status(500).json({ success: false, message: "Error creando asignación" });
    }
};

exports.removeCategoryAssignment = async (req, res) => {
    try {
        const { categoryId } = req.params;
        await removeCategoryAssignmentDB(req.user.tenant_id, categoryId);
        res.json({ success: true, message: "Asignación eliminada" });
    } catch (error) {
        console.error("Error en removeCategoryAssignment:", error);
        res.status(500).json({ success: false, message: "Error eliminando asignación" });
    }
};

exports.createPrintJobsForOrder = async (req, res) => {
    try {
        const jobs = await createPrintJobsForOrderDB(req.user.tenant_id, req.body);
        res.json({ success: true, message: "Trabajos de impresión creados", jobs });
    } catch (error) {
        console.error("Error en createPrintJobsForOrder:", error);
        res.status(500).json({ success: false, message: "Error creando trabajos de impresión" });
    }
};
