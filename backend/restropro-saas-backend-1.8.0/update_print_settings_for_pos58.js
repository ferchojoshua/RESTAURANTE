const { getMySqlPromiseConnection } = require("./src/config/mysql.db");

async function updatePrintSettingsForPOS58() {
    const conn = await getMySqlPromiseConnection();
    
    try {
        console.log("🔄 Actualizando configuración de impresión para POS-58...");
        
        // Obtener todos los tenants
        const [tenants] = await conn.query("SELECT id FROM tenants");
        
        for (const tenant of tenants) {
            const tenantId = tenant.id;
            
            // Verificar si ya existe configuración de impresión
            const [existingSettings] = await conn.query(
                "SELECT * FROM print_settings WHERE tenant_id = ?",
                [tenantId]
            );
            
            if (existingSettings.length > 0) {
                // Actualizar configuración existente
                await conn.query(`
                    UPDATE print_settings 
                    SET page_format = '58', 
                        is_enable_print = 1,
                        show_store_details = 1,
                        show_customer_details = 1,
                        print_token = 1
                    WHERE tenant_id = ?
                `, [tenantId]);
                
                console.log(`✅ Tenant ${tenantId}: Configuración actualizada para POS-58`);
            } else {
                // Crear nueva configuración
                await conn.query(`
                    INSERT INTO print_settings 
                    (tenant_id, page_format, header, footer, show_notes, is_enable_print, show_store_details, show_customer_details, print_token)
                    VALUES (?, '58', NULL, NULL, 1, 1, 1, 1, 1)
                `, [tenantId]);
                
                console.log(`✅ Tenant ${tenantId}: Nueva configuración creada para POS-58`);
            }
        }
        
        console.log("🎉 Configuración de impresión actualizada exitosamente para todos los tenants");
        
    } catch (error) {
        console.error("❌ Error actualizando configuración de impresión:", error);
        throw error;
    } finally {
        conn.release();
    }
}

// Ejecutar el script
updatePrintSettingsForPOS58()
    .then(() => {
        console.log("✅ Script completado exitosamente");
        process.exit(0);
    })
    .catch((error) => {
        console.error("❌ Error en el script:", error);
        process.exit(1);
    });
