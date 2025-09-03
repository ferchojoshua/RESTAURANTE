require('dotenv').config({});
const { getMySqlPromiseConnection } = require('./src/config/mysql.db');

async function checkOrdersStructure() {
    const conn = await getMySqlPromiseConnection();
    
    try {
        console.log('=== 📋 VERIFICANDO ESTRUCTURA DE ORDERS ===');
        
        // 1. Ver estructura completa
        const [columns] = await conn.query('SHOW COLUMNS FROM orders');
        console.log('\nColumnas de la tabla orders:');
        columns.forEach(col => {
            console.log(`  - ${col.Field}: ${col.Type} ${col.Null} ${col.Key} ${col.Default || ''}`);
        });
        
        // 2. Ver algunas órdenes existentes
        console.log('\n📊 Órdenes existentes:');
        const [orders] = await conn.query('SELECT id, table_id, status, delivery_type, customer_type FROM orders LIMIT 3');
        orders.forEach(order => {
            console.log(`  - ID: ${order.id}, Mesa: ${order.table_id}, Status: "${order.status}", Delivery: "${order.delivery_type}", Customer: "${order.customer_type}"`);
        });
        
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        conn.release();
        process.exit(0);
    }
}

checkOrdersStructure();

