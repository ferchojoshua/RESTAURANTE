const { getMySqlPromiseConnection } = require("./src/config/mysql.db");

async function checkStoreImage() {
    const conn = await getMySqlPromiseConnection();
    
    try {
        console.log("🔍 Verificando configuración de imagen de la tienda...");
        
        // Obtener todos los tenants con sus configuraciones de tienda
        const [stores] = await conn.query(`
            SELECT 
                sd.tenant_id,
                sd.store_name,
                sd.store_image,
                sd.address,
                sd.phone,
                sd.email,
                ps.page_format,
                ps.is_enable_print,
                ps.show_store_details
            FROM store_details sd
            LEFT JOIN print_settings ps ON sd.tenant_id = ps.tenant_id
            ORDER BY sd.tenant_id
        `);
        
        console.log("\n📊 Configuración actual:");
        console.log("=".repeat(80));
        
        stores.forEach(store => {
            console.log(`\n🏪 Tenant ID: ${store.tenant_id}`);
            console.log(`   Nombre: ${store.store_name || 'No configurado'}`);
            console.log(`   Imagen: ${store.store_image || 'No configurada'}`);
            console.log(`   Dirección: ${store.address || 'No configurada'}`);
            console.log(`   Teléfono: ${store.phone || 'No configurado'}`);
            console.log(`   Email: ${store.email || 'No configurado'}`);
            console.log(`   Formato página: ${store.page_format || 'No configurado'}`);
            console.log(`   Impresión habilitada: ${store.is_enable_print ? 'Sí' : 'No'}`);
            console.log(`   Mostrar detalles tienda: ${store.show_store_details ? 'Sí' : 'No'}`);
        });
        
        // Verificar si hay imágenes configuradas
        const storesWithImages = stores.filter(store => store.store_image && store.store_image.trim() !== '');
        const storesWithoutImages = stores.filter(store => !store.store_image || store.store_image.trim() === '');
        
        console.log("\n📈 Estadísticas:");
        console.log(`   Tiendas con imagen: ${storesWithImages.length}`);
        console.log(`   Tiendas sin imagen: ${storesWithoutImages.length}`);
        
        if (storesWithoutImages.length > 0) {
            console.log("\n⚠️  Tiendas sin imagen configurada:");
            storesWithoutImages.forEach(store => {
                console.log(`   - Tenant ${store.tenant_id}: ${store.store_name || 'Sin nombre'}`);
            });
            
            console.log("\n💡 Recomendaciones:");
            console.log("   1. Ve a Configuración > Detalles de la Tienda");
            console.log("   2. Sube una imagen para el logo de la tienda");
            console.log("   3. Guarda los cambios");
        }
        
        // Verificar configuración de impresión
        const storesWithoutPrintSettings = stores.filter(store => !store.page_format);
        
        if (storesWithoutPrintSettings.length > 0) {
            console.log("\n⚠️  Tiendas sin configuración de impresión:");
            storesWithoutPrintSettings.forEach(store => {
                console.log(`   - Tenant ${store.tenant_id}: ${store.store_name || 'Sin nombre'}`);
            });
            
            console.log("\n💡 Para configurar impresión POS-58:");
            console.log("   Ejecuta: UPDATE print_settings SET page_format = '58' WHERE tenant_id = X;");
        }
        
    } catch (error) {
        console.error("❌ Error verificando configuración:", error);
        throw error;
    } finally {
        conn.release();
    }
}

// Ejecutar el script
checkStoreImage()
    .then(() => {
        console.log("\n✅ Verificación completada");
        process.exit(0);
    })
    .catch((error) => {
        console.error("❌ Error en el script:", error);
        process.exit(1);
    });
