const { getMySqlPromiseConnection } = require('./src/config/mysql.db');

async function debugCategoryAssignments() {
    let connection;
    try {
        connection = await getMySqlPromiseConnection();
        
        console.log('🔍 Debuggeando getCategoryAssignments...');
        
        // Verificar si existe la tabla printer_stations
        const [printerStations] = await connection.execute(
            "SHOW TABLES LIKE 'printer_stations'"
        );
        console.log('📋 Tabla printer_stations:', printerStations);
        
        // Verificar si existe la tabla category_printer_assignments
        const [assignments] = await connection.execute(
            "SHOW TABLES LIKE 'category_printer_assignments'"
        );
        console.log('📋 Tabla category_printer_assignments:', assignments);
        
        // Intentar ejecutar la consulta problemática con tenant_id = 16
        const tenantId = 16;
        console.log(`\n🧪 Probando consulta con tenant_id = ${tenantId}...`);
        
        try {
            // Primero crear la tabla si no existe
            const createTableSql = `
                CREATE TABLE IF NOT EXISTS category_printer_assignments (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    tenant_id INT NOT NULL,
                    category_id INT NOT NULL,
                    station_id INT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    UNIQUE KEY unique_category_assignment (tenant_id, category_id)
                )
            `;
            await connection.execute(createTableSql);
            console.log('✅ Tabla category_printer_assignments creada/verificada');
            
            // Ahora intentar la consulta original
            const sql = `
                SELECT cpa.*, ps.station_name, c.title as category_name 
                FROM category_printer_assignments cpa
                LEFT JOIN printer_stations ps ON cpa.station_id = ps.id
                LEFT JOIN categories c ON cpa.category_id = c.id
                WHERE cpa.tenant_id = ?
            `;
            const [results] = await connection.execute(sql, [tenantId]);
            console.log('✅ Consulta ejecutada exitosamente');
            console.log('📊 Resultados:', results);
            
        } catch (queryError) {
            console.error('❌ Error en la consulta:', queryError.message);
            console.error('📝 Detalles del error:', queryError);
            
            // Intentar consulta más simple
            console.log('\n🔧 Intentando consulta simplificada...');
            try {
                const simpleQuery = `
                    SELECT * FROM category_printer_assignments 
                    WHERE tenant_id = ?
                `;
                const [simpleResults] = await connection.execute(simpleQuery, [tenantId]);
                console.log('✅ Consulta simple exitosa:', simpleResults);
            } catch (simpleError) {
                console.error('❌ Error en consulta simple:', simpleError.message);
            }
        }
        
    } catch (error) {
        console.error('❌ Error general:', error);
    } finally {
        if (connection) {
            connection.release();
        }
    }
}

debugCategoryAssignments();