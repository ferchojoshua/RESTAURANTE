const { getMySqlPromiseConnection } = require('./src/config/mysql.db');

async function checkCategoriesTable() {
    let connection;
    try {
        connection = await getMySqlPromiseConnection();
        
        // Verificar si existe la tabla categories
        const [tables] = await connection.execute(
            "SHOW TABLES LIKE 'categories'"
        );
        
        console.log('🔍 Verificando tabla categories...');
        console.log('Tablas encontradas:', tables);
        
        if (tables.length === 0) {
            console.log('❌ La tabla categories NO existe');
            console.log('💡 Esto explica el error 500 en getCategoryAssignments');
            
            // Verificar qué tablas existen que contengan 'cat'
            const [allTables] = await connection.execute("SHOW TABLES");
            const categoryTables = allTables.filter(table => 
                Object.values(table)[0].toLowerCase().includes('cat')
            );
            console.log('📋 Tablas relacionadas con categorías:', categoryTables);
        } else {
            console.log('✅ La tabla categories SÍ existe');
            
            // Verificar estructura
            const [structure] = await connection.execute(
                "DESCRIBE categories"
            );
            console.log('📊 Estructura de la tabla categories:', structure);
        }
        
    } catch (error) {
        console.error('❌ Error verificando tabla categories:', error);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

checkCategoriesTable();