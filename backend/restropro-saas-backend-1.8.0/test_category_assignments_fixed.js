const mysql = require('mysql2/promise');

// Simular la función corregida
const query = async (sql, params) => {
    const connection = await mysql.createConnection({
        host: 'localhost',
        user: 'root',
        password: '',
        database: 'restropro_saas'
    });
    
    try {
        const [rows] = await connection.execute(sql, params);
        return rows;
    } finally {
        await connection.end();
    }
};

const getCategoryAssignmentsDB = async (tenantId) => {
    try {
        console.log(`🔍 Probando getCategoryAssignments para tenant_id: ${tenantId}`);
        
        const sql = `
            SELECT cpa.*, ps.station_name, c.title as category_name 
            FROM category_printer_assignments cpa
            LEFT JOIN printer_stations ps ON cpa.printer_station_id = ps.id
            LEFT JOIN categories c ON cpa.category_id = c.id
            WHERE cpa.tenant_id = ?
        `;
        
        console.log('📝 Ejecutando consulta SQL corregida...');
        const assignments = await query(sql, [tenantId]);
        
        console.log('✅ Consulta ejecutada exitosamente!');
        console.log(`📊 Resultados encontrados: ${assignments.length}`);
        console.log('📋 Datos:', JSON.stringify(assignments, null, 2));
        
        return assignments;
    } catch (error) {
        console.error('❌ Error al obtener asignaciones de categorías:', error.message);
        throw error;
    }
};

// Probar con tenant_id = 16
getCategoryAssignmentsDB(16)
    .then(() => {
        console.log('🎉 Prueba completada exitosamente!');
        process.exit(0);
    })
    .catch((error) => {
        console.error('💥 Error en la prueba:', error.message);
        process.exit(1);
    });