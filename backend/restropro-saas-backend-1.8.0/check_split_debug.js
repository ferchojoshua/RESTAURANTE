require('dotenv').config({});
const { getMySqlPromiseConnection } = require('./src/config/mysql.db');

async function checkSplitBills() {
    const conn = await getMySqlPromiseConnection();
    
    try {
        console.log('=== 🔍 VERIFICANDO SPLIT BILLS ===');
        
        // 1. Verificar si existe la vista split_bills_detailed
        console.log('\n1. Verificando vista split_bills_detailed...');
        try {
            const [views] = await conn.query("SHOW TABLES LIKE 'split_bills_detailed'");
            console.log('Vista existe:', views.length > 0 ? 'SÍ' : 'NO');
        } catch (error) {
            console.log('Error verificando vista:', error.message);
        }
        
        // 2. Verificar tabla split_bills
        console.log('\n2. Verificando tabla split_bills...');
        const [splitBills] = await conn.query('SELECT * FROM split_bills LIMIT 5');
        console.log('Split bills encontradas:', splitBills.length);
        splitBills.forEach(split => {
            console.log('  - ID:', split.id, 'Nombre:', split.split_name, 'Status:', split.status, 'Total:', split.total_amount);
        });
        
        // 3. Verificar órdenes activas
        console.log('\n3. Verificando órdenes activas...');
        const [orders] = await conn.query("SELECT id, table_id, status FROM orders WHERE status != 'completed' LIMIT 5");
        console.log('Órdenes activas:', orders.length);
        orders.forEach(order => {
            console.log('  - Orden ID:', order.id, 'Mesa:', order.table_id, 'Status:', order.status);
        });
        
    } catch (error) {
        console.error('Error:', error);
    } finally {
        conn.release();
        process.exit(0);
    }
}

checkSplitBills();