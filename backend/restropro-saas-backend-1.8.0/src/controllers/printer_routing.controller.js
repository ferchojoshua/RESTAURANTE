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
    processPendingPrintJobs, // Exportar la nueva función
    generateReceiptContent,
    generateKitchenTicketContent
} = require("../services/printer_routing.service");

exports.getPrinterStations = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const stations = await getPrinterStationsDB(tenantId);

        return res.status(200).json({
            success: true,
            stations
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: req.__("printer.error_loading_stations")
        });
    }
};

exports.createPrinterStation = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const username = req.user.username;
        const stationData = req.body;

            console.log("🚀 Controlador createPrinterStation - datos recibidos:", stationData);
        console.log("🚀 Tenant ID:", tenantId);

        // VALIDACIÓN CORREGIDA: usar los nombres correctos
        if (!stationData.station_name || !stationData.station_type) {
            console.error("❌ Validación fallida en creación - faltan campos requeridos:");
            console.error("   station_name:", stationData.station_name);
            console.error("   station_type:", stationData.station_type);
            return res.status(400).json({
                success: false,
                message: req.__("printer.station_data_required")
            });
        }

        const stationId = await createPrinterStationDB(tenantId, stationData, username);

        return res.status(200).json({
            success: true,
            message: req.__("printer.station_created_successfully"),
            stationId
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: req.__("printer.error_creating_station")
        });
    }
};

exports.updatePrinterStation = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const stationId = req.params.stationId;
        const stationData = req.body;

        console.log("🔄 Controlador updatePrinterStation - datos recibidos:", stationData);
        console.log("🔄 Station ID:", stationId);
        console.log("🔄 Tenant ID:", tenantId);

        // CORREGIR VALIDACIÓN: usar los nombres correctos
        if (!stationData.station_name || !stationData.station_type) {
            console.error("❌ Validación fallida - faltan campos requeridos:");
            console.error("   station_name:", stationData.station_name);
            console.error("   station_type:", stationData.station_type);
            return res.status(400).json({
                success: false,
                message: req.__("printer.station_data_required")
            });
        }

        await updatePrinterStationDB(tenantId, stationId, stationData);

        return res.status(200).json({
            success: true,
            message: req.__("printer.station_updated_successfully")
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: req.__("printer.error_updating_station")
        });
    }
};

exports.deletePrinterStation = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const stationId = req.params.stationId;

        await deletePrinterStationDB(tenantId, stationId);

        return res.status(200).json({
            success: true,
            message: req.__("printer.station_deleted_successfully")
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: error.message || req.__("printer.error_deleting_station")
        });
    }
};

exports.getCategoryAssignments = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const assignments = await getCategoryAssignmentsDB(tenantId);

        return res.status(200).json({
            success: true,
            assignments
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: req.__("printer.error_loading_assignments")
        });
    }
};

exports.setCategoryAssignment = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const { categoryId, stationId, assignmentData } = req.body;

        console.log("🔗 Controlador setCategoryAssignment - datos recibidos:", req.body);
        console.log("🔗 Category ID:", categoryId);
        console.log("🔗 Station ID:", stationId);
        console.log("🔗 Assignment Data:", assignmentData);
        console.log("🔗 Tenant ID:", tenantId);

        if (!categoryId || !stationId) {
            console.error("❌ Validación fallida - faltan categoryId o stationId");
            return res.status(400).json({
                success: false,
                message: req.__("printer.assignment_data_required")
            });
        }

        await setCategoryAssignmentDB(tenantId, categoryId, stationId, assignmentData);

        return res.status(200).json({
            success: true,
            message: req.__("printer.assignment_saved_successfully")
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: req.__("printer.error_saving_assignment")
        });
    }
};

exports.removeCategoryAssignment = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const categoryId = req.params.categoryId;

        await removeCategoryAssignmentDB(tenantId, categoryId);

        return res.status(200).json({
            success: true,
            message: req.__("printer.assignment_removed_successfully")
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: req.__("printer.error_removing_assignment")
        });
    }
};

exports.createPrintJobsForOrder = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const orderData = req.body; // Se espera que req.body contenga orderId, items, customerInfo, etc.

        if (!orderData || !orderData.orderId) {
            return res.status(400).json({
                success: false,
                message: req.__("printer.order_id_required") || "orderId es requerido en orderData"
            });
        }

        const jobsCreated = await createPrintJobsForOrderDB(tenantId, orderData);

        return res.status(200).json({
            success: true,
            message: req.__("printer.print_jobs_created"),
            jobsCreated
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: req.__("printer.error_creating_print_jobs")
        });
    }
};

exports.getPendingPrintJobs = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const stationId = req.query.stationId;

        const jobs = await getPendingPrintJobsDB(tenantId, stationId);

        return res.status(200).json({
            success: true,
            jobs
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: req.__("printer.error_loading_print_jobs")
        });
    }
};

// NUEVO: Ejecutar trabajos de impresión pendientes automáticamente
exports.processPendingPrintJobs = async (req, res) => {
    try {
        // Asignar un tenant_id por defecto para el agente, o leer de configuración si existe
        // Por ahora, para el agente, se puede usar un tenant_id fijo o el de la solicitud si se incluyó en el token del agente.
        // Para simplificar, asumiremos req.user.tenant_id si está disponible o un valor por defecto.
        const tenantId = req.user && req.user.tenant_id ? req.user.tenant_id : 1; // Asumir tenant_id 1 si no está en el token del agente

        const { printToUSB } = require('../services/usb_printer.service');
        
        console.log('🖨️ Procesando trabajos de impresión pendientes (desde Agente)...');
        
        // Obtener trabajos pendientes
        const jobs = await getPendingPrintJobsDB(tenantId);
        
        if (jobs.length === 0) {
            return res.status(200).json({
                success: true,
                message: 'No hay trabajos de impresión pendientes',
                processed: 0
            });
        }
        
        let processed = 0;
        let errors = [];
        
        for (const job of jobs) {
            try {
                console.log(`🖨️ Agente: Procesando trabajo ${job.id} para estación ${job.station_name}...`);
                
                let printerName = job.usb_printer_name || job.printer_name || 'POS-80';
                
                console.log(`🖨️ Agente: Imprimiendo en: ${printerName}`);
                console.log(`🖨️ Agente: Contenido del trabajo:`, job.content?.substring(0, 100) + '...');
                
                const printResult = await printToUSB(printerName, job.content, {
                    fontSize: 'large',
                    paperWidth: 80
                });
                
                if (printResult.success) {
                    await markPrintJobCompletedDB(tenantId, job.id);
                    processed++;
                    console.log(`✅ Agente: Trabajo ${job.id} completado exitosamente`);
                } else {
                    throw new Error(printResult.message || 'Error desconocido en impresión');
                }
                
            } catch (jobError) {
                console.error(`❌ Agente: Error procesando trabajo ${job.id}:`, jobError);
                errors.push({
                    jobId: job.id,
                    stationName: job.station_name,
                    error: jobError.message
                });
                
                await markPrintJobFailedDB(tenantId, job.id, jobError.message);
            }
        }
        
        return res.status(200).json({
            success: true,
            message: `Agente: Procesados ${processed} trabajos de impresión`,
            processed,
            total: jobs.length,
            errors: errors.length > 0 ? errors : undefined
        });
        
    } catch (error) {
        console.error('❌ Agente: Error procesando trabajos de impresión:', error);
        return res.status(500).json({
            success: false,
            message: 'Error procesando trabajos de impresión'
        });
    }
};

exports.markPrintJobCompleted = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const jobId = req.params.jobId;

        await markPrintJobCompletedDB(tenantId, jobId);

        return res.status(200).json({
            success: true,
            message: req.__("printer.print_job_completed")
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: req.__("printer.error_completing_print_job")
        });
    }
};

exports.markPrintJobFailed = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        const jobId = req.params.jobId;
        const { errorMessage } = req.body;

        await markPrintJobFailedDB(tenantId, jobId, errorMessage);

        return res.status(200).json({
            success: true,
            message: req.__("printer.print_job_marked_failed")
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: req.__("printer.error_marking_print_job_failed")
        });
    }
};
