const { getMySqlPromiseConnection } = require('./src/config/mysql.db');

async function checkTableStructure() {
    let connection;
    try {
        connection = await getMySqlPromiseConnection();
        
        console.log('🔍 Verificando estructura de category_printer_assignments...');
        
        // Verificar estructura de la tabla
        const [structure] = await connection.execute(
            "DESCRIBE category_printer_assignments"
        );
        console.log('📊 Estructura actual:', structure);
        
        // Verificar si existe la columna station_id
        const hasStationId = structure.some(col => col.Field === 'station_id');
        console.log('🔍 ¿Tiene columna station_id?', hasStationId);
        
        if (!hasStationId) {
            console.log('❌ PROBLEMA ENCONTRADO: La tabla no tiene la columna station_id');
            console.log('💡 Necesitamos agregar esta columna o usar una columna diferente');
            
            // Verificar qué columnas relacionadas con printer/station existen
            const printerColumns = structure.filter(col => 
                col.Field.toLowerCase().includes('printer') || 
                col.Field.toLowerCase().includes('station')
            );
            console.log('🖨️ Columnas relacionadas con printer/station:', printerColumns);
        }
        
        // También verificar la estructura de printer_stations
        console.log('\n🔍 Verificando estructura de printer_stations...');
        const [printerStructure] = await connection.execute(
            "DESCRIBE printer_stations"
        );
        console.log('📊 Estructura de printer_stations:', printerStructure);
        
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        if (connection) {
            connection.release();
        }
    }
}

checkTableStructure();