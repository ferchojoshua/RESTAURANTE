const mysql = require('mysql2/promise');

async function testDatabase() {
    try {
        const connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: '',
            database: 'restropro_saas'
        });
        
        console.log('✅ Conexión a la base de datos exitosa');
        
        // Verificar si existe la tabla print_jobs
        const [tables] = await connection.execute("SHOW TABLES LIKE 'print_jobs'");
        
        if (tables.length === 0) {
            console.log('❌ La tabla print_jobs NO existe');
        } else {
            console.log('✅ La tabla print_jobs existe');
            
            // Mostrar estructura de la tabla
            const [structure] = await connection.execute('DESCRIBE print_jobs');
            console.log('📋 Estructura de la tabla print_jobs:');
            structure.forEach(field => {
                console.log(`  - ${field.Field}: ${field.Type} ${field.Null === 'YES' ? '(NULL)' : '(NOT NULL)'}`);
            });
            
            // Contar registros
            const [count] = await connection.execute('SELECT COUNT(*) as total FROM print_jobs');
            console.log(`📊 Total de registros en print_jobs: ${count[0].total}`);
        }
        
        await connection.end();
    } catch (error) {
        console.error('❌ Error:', error.message);
    }
}

testDatabase();