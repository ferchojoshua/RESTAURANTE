/**
 * Servicio de sincronización automática de impresoras
 * Detecta impresoras disponibles y las sincroniza con la base de datos
 */

const { query } = require('../config/mysql.db');
const { detectUSBPrinters, detectWindowsPrinters, detectMacPrinters, detectLinuxPrinters } = require('./usb_printer.service');
const os = require('os');

/**
 * Detecta todas las impresoras disponibles según la plataforma
 */
const detectAllPrinters = async () => {
    try {
        const platform = os.platform();
        let printers = [];
        
        console.log('🔍 Detectando impresoras en plataforma:', platform);
        
        switch (platform) {
            case 'win32':
                printers = await detectWindowsPrinters();
                break;
            case 'darwin':
                printers = await detectMacPrinters();
                break;
            case 'linux':
                printers = await detectLinuxPrinters();
                break;
            default:
                console.warn('⚠️ Plataforma no soportada para detección automática:', platform);
                printers = await detectUSBPrinters(); // Fallback
        }
        
        // Filtrar impresoras útiles (excluir virtuales innecesarias)
        const filteredPrinters = printers.filter(printer => {
            const name = printer.name?.toLowerCase() || '';
            
            // Excluir impresoras virtuales comunes
            const virtualPrinters = [
                'onenote', 'adobe pdf', 'fax', 'xps document writer',
                'send to onenote', 'microsoft print to pdf'
            ];
            
            const isVirtual = virtualPrinters.some(virtual => name.includes(virtual));
            
            // Mantener solo impresoras físicas o útiles como "Microsoft Print to PDF"
            return !isVirtual || name.includes('microsoft print to pdf');
        });
        
        console.log(`✅ ${filteredPrinters.length} impresoras útiles detectadas`);
        return filteredPrinters;
        
    } catch (error) {
        console.error('❌ Error detectando impresoras:', error);
        return [];
    }
};

/**
 * Sincroniza impresoras detectadas con la base de datos
 */
const syncPrintersWithDatabase = async (tenantId, detectedPrinters = null) => {
    try {
        console.log('🔄 Iniciando sincronización de impresoras para tenant:', tenantId);
        
        // Detectar impresoras si no se proporcionaron
        if (!detectedPrinters) {
            detectedPrinters = await detectAllPrinters();
        }
        
        if (detectedPrinters.length === 0) {
            console.log('⚠️ No se detectaron impresoras para sincronizar');
            return { success: true, message: 'No hay impresoras para sincronizar', synced: 0 };
        }
        
        // Obtener estaciones existentes
        const existingStations = await query(
            'SELECT * FROM printer_stations WHERE tenant_id = ?',
            [tenantId]
        );
        
        console.log(`📋 ${existingStations.length} estaciones existentes encontradas`);
        
        let syncedCount = 0;
        let updatedCount = 0;
        
        for (const printer of detectedPrinters) {
            const printerName = printer.name;
            
            // Verificar si ya existe una estación para esta impresora
            const existingStation = existingStations.find(station => 
                station.usb_printer_name === printerName
            );
            
            if (existingStation) {
                // Actualizar estación existente si está inactiva
                if (!existingStation.is_active) {
                    await query(
                        'UPDATE printer_stations SET is_active = 1, updated_at = NOW() WHERE id = ?',
                        [existingStation.id]
                    );
                    updatedCount++;
                    console.log(`✅ Estación reactivada: ${printerName}`);
                }
            } else {
                // Crear nueva estación automáticamente
                const stationData = {
                    tenant_id: tenantId,
                    station_name: `Auto-${printerName}`,
                    station_type: determineStationType(printerName),
                    connection_type: 'usb',
                    usb_printer_name: printerName,
                    is_active: 1,
                    is_default: existingStations.length === 0 ? 1 : 0, // Primera estación como default
                    print_header: 1,
                    print_footer: 1,
                    header_text: '',
                    footer_text: '',
                    paper_width: 80,
                    font_size: 'medium'
                };
                
                const insertSql = `
                    INSERT INTO printer_stations (
                        tenant_id, station_name, station_type, connection_type,
                        usb_printer_name, is_active, is_default,
                        print_header, print_footer, header_text, footer_text,
                        paper_width, font_size, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
                `;
                
                const result = await query(insertSql, [
                    stationData.tenant_id,
                    stationData.station_name,
                    stationData.station_type,
                    stationData.connection_type,
                    stationData.usb_printer_name,
                    stationData.is_active,
                    stationData.is_default,
                    stationData.print_header,
                    stationData.print_footer,
                    stationData.header_text,
                    stationData.footer_text,
                    stationData.paper_width,
                    stationData.font_size
                ]);
                
                syncedCount++;
                console.log(`✅ Nueva estación creada: ${stationData.station_name} (ID: ${result.insertId})`);
            }
        }
        
        // Desactivar estaciones cuyas impresoras ya no están disponibles
        const detectedPrinterNames = detectedPrinters.map(p => p.name);
        const stationsToDeactivate = existingStations.filter(station => 
            station.usb_printer_name && 
            !detectedPrinterNames.includes(station.usb_printer_name) &&
            station.is_active
        );
        
        let deactivatedCount = 0;
        for (const station of stationsToDeactivate) {
            await query(
                'UPDATE printer_stations SET is_active = 0, updated_at = NOW() WHERE id = ?',
                [station.id]
            );
            deactivatedCount++;
            console.log(`⚠️ Estación desactivada (impresora no disponible): ${station.station_name}`);
        }
        
        const summary = {
            success: true,
            message: `Sincronización completada: ${syncedCount} nuevas, ${updatedCount} reactivadas, ${deactivatedCount} desactivadas`,
            synced: syncedCount,
            updated: updatedCount,
            deactivated: deactivatedCount,
            total_detected: detectedPrinters.length
        };
        
        console.log('✅ Sincronización completada:', summary);
        return summary;
        
    } catch (error) {
        console.error('❌ Error en sincronización de impresoras:', error);
        throw error;
    }
};

/**
 * Determina el tipo de estación basado en el nombre de la impresora
 */
const determineStationType = (printerName) => {
    const name = printerName.toLowerCase();
    
    if (name.includes('kitchen') || name.includes('cocina')) {
        return 'kitchen';
    } else if (name.includes('bar') || name.includes('bebida')) {
        return 'bar';
    } else if (name.includes('receipt') || name.includes('recibo') || name.includes('ticket')) {
        return 'receipt';
    } else {
        return 'general';
    }
};

/**
 * Ejecuta sincronización automática para todos los tenants activos
 */
const syncAllTenants = async () => {
    try {
        console.log('🔄 Iniciando sincronización automática para todos los tenants...');
        
        // Obtener todos los tenants activos
        const tenants = await query(
            'SELECT id, name FROM tenants WHERE is_active = 1'
        );
        
        console.log(`📋 ${tenants.length} tenants activos encontrados`);
        
        const results = [];
        
        for (const tenant of tenants) {
            try {
                console.log(`🔄 Sincronizando tenant: ${tenant.name} (ID: ${tenant.id})`);
                const result = await syncPrintersWithDatabase(tenant.id);
                results.push({
                    tenant_id: tenant.id,
                    tenant_name: tenant.name,
                    ...result
                });
            } catch (error) {
                console.error(`❌ Error sincronizando tenant ${tenant.id}:`, error);
                results.push({
                    tenant_id: tenant.id,
                    tenant_name: tenant.name,
                    success: false,
                    message: error.message
                });
            }
        }
        
        return {
            success: true,
            message: 'Sincronización global completada',
            results
        };
        
    } catch (error) {
        console.error('❌ Error en sincronización global:', error);
        throw error;
    }
};

/**
 * Programa sincronización automática cada cierto intervalo
 */
let syncInterval = null;

const startAutoSync = (intervalMinutes = 30) => {
    if (syncInterval) {
        clearInterval(syncInterval);
    }
    
    console.log(`🕐 Iniciando sincronización automática cada ${intervalMinutes} minutos`);
    
    syncInterval = setInterval(async () => {
        try {
            console.log('⏰ Ejecutando sincronización automática programada...');
            await syncAllTenants();
        } catch (error) {
            console.error('❌ Error en sincronización automática:', error);
        }
    }, intervalMinutes * 60 * 1000);
    
    // Ejecutar una vez al inicio
    setTimeout(async () => {
        try {
            console.log('🚀 Ejecutando sincronización inicial...');
            await syncAllTenants();
        } catch (error) {
            console.error('❌ Error en sincronización inicial:', error);
        }
    }, 5000); // Esperar 5 segundos antes de la primera ejecución
};

const stopAutoSync = () => {
    if (syncInterval) {
        clearInterval(syncInterval);
        syncInterval = null;
        console.log('⏹️ Sincronización automática detenida');
    }
};

module.exports = {
    detectAllPrinters,
    syncPrintersWithDatabase,
    syncAllTenants,
    startAutoSync,
    stopAutoSync,
    determineStationType
};