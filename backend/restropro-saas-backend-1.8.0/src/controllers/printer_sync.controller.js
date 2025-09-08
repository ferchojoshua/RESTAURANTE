/**
 * Controlador para la sincronización automática de impresoras
 */

const {
    detectAllPrinters,
    syncPrintersWithDatabase,
    syncAllTenants,
    startAutoSync,
    stopAutoSync
} = require('../services/printer_sync.service');

/**
 * Detectar todas las impresoras disponibles
 */
exports.detectAllPrinters = async (req, res) => {
    try {
        console.log('🔍 Detectando todas las impresoras disponibles...');
        const printers = await detectAllPrinters();
        
        res.json({
            success: true,
            message: `${printers.length} impresoras detectadas`,
            printers,
            platform: require('os').platform()
        });
    } catch (error) {
        console.error('❌ Error detectando impresoras:', error);
        res.status(500).json({
            success: false,
            message: 'Error detectando impresoras',
            error: error.message
        });
    }
};

/**
 * Sincronizar impresoras detectadas con la base de datos para el tenant actual
 */
exports.syncPrinters = async (req, res) => {
    try {
        const tenantId = req.user.tenant_id;
        console.log('🔄 Sincronizando impresoras para tenant:', tenantId);
        
        const result = await syncPrintersWithDatabase(tenantId);
        
        res.json(result);
    } catch (error) {
        console.error('❌ Error sincronizando impresoras:', error);
        res.status(500).json({
            success: false,
            message: 'Error sincronizando impresoras',
            error: error.message
        });
    }
};

/**
 * Sincronizar impresoras para todos los tenants (solo superadmin)
 */
exports.syncAllTenants = async (req, res) => {
    try {
        // Verificar si es superadmin (puedes ajustar esta lógica según tu sistema)
        if (!req.user.is_superadmin && req.user.role !== 'superadmin') {
            return res.status(403).json({
                success: false,
                message: 'Solo los superadministradores pueden ejecutar esta acción'
            });
        }
        
        console.log('🔄 Sincronizando impresoras para todos los tenants...');
        const result = await syncAllTenants();
        
        res.json(result);
    } catch (error) {
        console.error('❌ Error sincronizando todos los tenants:', error);
        res.status(500).json({
            success: false,
            message: 'Error sincronizando todos los tenants',
            error: error.message
        });
    }
};

/**
 * Iniciar sincronización automática
 */
exports.startAutoSync = async (req, res) => {
    try {
        const { intervalMinutes = 30 } = req.body;
        
        // Verificar si es superadmin
        if (!req.user.is_superadmin && req.user.role !== 'superadmin') {
            return res.status(403).json({
                success: false,
                message: 'Solo los superadministradores pueden controlar la sincronización automática'
            });
        }
        
        startAutoSync(intervalMinutes);
        
        res.json({
            success: true,
            message: `Sincronización automática iniciada cada ${intervalMinutes} minutos`
        });
    } catch (error) {
        console.error('❌ Error iniciando sincronización automática:', error);
        res.status(500).json({
            success: false,
            message: 'Error iniciando sincronización automática',
            error: error.message
        });
    }
};

/**
 * Detener sincronización automática
 */
exports.stopAutoSync = async (req, res) => {
    try {
        // Verificar si es superadmin
        if (!req.user.is_superadmin && req.user.role !== 'superadmin') {
            return res.status(403).json({
                success: false,
                message: 'Solo los superadministradores pueden controlar la sincronización automática'
            });
        }
        
        stopAutoSync();
        
        res.json({
            success: true,
            message: 'Sincronización automática detenida'
        });
    } catch (error) {
        console.error('❌ Error deteniendo sincronización automática:', error);
        res.status(500).json({
            success: false,
            message: 'Error deteniendo sincronización automática',
            error: error.message
        });
    }
};

/**
 * Obtener estado de la sincronización automática
 */
exports.getSyncStatus = async (req, res) => {
    try {
        // Aquí podrías implementar lógica para verificar si la sincronización está activa
        // Por simplicidad, devolvemos un estado básico
        res.json({
            success: true,
            message: 'Estado de sincronización obtenido',
            isActive: true, // Esto debería ser dinámico
            lastSync: new Date().toISOString() // Esto debería venir de una base de datos o cache
        });
    } catch (error) {
        console.error('❌ Error obteniendo estado de sincronización:', error);
        res.status(500).json({
            success: false,
            message: 'Error obteniendo estado de sincronización',
            error: error.message
        });
    }
};

/**
 * Endpoint de prueba para sincronización manual
 */
exports.testSync = async (req, res) => {
    try {
        console.log('🧪 Ejecutando prueba de sincronización...');
        
        // Detectar impresoras
        const printers = await detectAllPrinters();
        
        // Sincronizar para el tenant actual
        const syncResult = await syncPrintersWithDatabase(req.user.tenant_id, printers);
        
        res.json({
            success: true,
            message: 'Prueba de sincronización completada',
            detected_printers: printers,
            sync_result: syncResult
        });
    } catch (error) {
        console.error('❌ Error en prueba de sincronización:', error);
        res.status(500).json({
            success: false,
            message: 'Error en prueba de sincronización',
            error: error.message
        });
    }
};