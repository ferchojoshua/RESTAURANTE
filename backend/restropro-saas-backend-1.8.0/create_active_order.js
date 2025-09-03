require('dotenv').config({});
const { getMySqlPromiseConnection } = require('./src/config/mysql.db');

async function createActiveOrder() {
    const conn = await getMySqlPromiseConnection();
    
    try {
        console.log('=== 🚀 CREANDO ORDEN ACTIVA PARA PRUEBAS ===');
        
        // 1. Crear una orden activa (sin mesa específica)
        const [orderResult] = await conn.query(`
            INSERT INTO orders (table_id, delivery_type, customer_type, token_no, status, tenant_id)
            VALUES (NULL, 'dine_in', 'WALKIN', 999, 'created', 16)
        `);
        
        const orderId = orderResult.insertId;
        console.log('✅ Orden creada con ID:', orderId);
        
        // 2. Agregar item a la orden
        await conn.query(`
            INSERT INTO order_items (order_id, item_id, price, quantity, tenant_id)
            VALUES (?, 1, 125.00, 3, 16)
        `, [orderId]);
        
        console.log('✅ Item agregado a la orden');
        
        // 3. Crear una split bill para esta orden
        const [splitResult] = await conn.query(`
            INSERT INTO split_bills (tenant_id, original_order_id, table_id, customer_type, delivery_type, split_name, split_number, net_amount, tax_amount, service_charge_amount, total_amount, created_by, status)
            VALUES (16, ?, NULL, 'WALKIN', 'dine_in', 'Cuenta de Prueba - Testing', 1, 125.00, 0.00, 0.00, 125.00, 'admin@local.test', 'pending')
        `, [orderId]);
        
        const splitId = splitResult.insertId;
        console.log('✅ Split bill creada con ID:', splitId);
        
        // 4. Agregar items a la split bill
        await conn.query(`
            INSERT INTO split_bill_items (split_bill_id, order_item_id, item_id, price, quantity, tenant_id)
            SELECT ?, oi.id, oi.item_id, oi.price, 2, oi.tenant_id
            FROM order_items oi
            WHERE oi.order_id = ? AND oi.tenant_id = 16
        `, [splitId, orderId]);
        
        console.log('✅ Items agregados a la split bill');
        
        console.log('\n🎯 RESUMEN:');
        console.log('- Orden ID:', orderId, '(status: created)');
        console.log('- Split Bill ID:', splitId, '(status: pending)');
        console.log('- Mesa: Sin mesa específica');
        console.log('- Total: $125.00');
        
        console.log('\n📱 AHORA PRUEBA ESTO:');
        console.log('1. Ve a http://localhost:5173');
        console.log('2. Ve a "Pedidos"');
        console.log('3. Busca una orden activa');
        console.log('4. Deberías ver información DEBUG y la "Cuenta de Prueba - Testing"');
        console.log('5. Haz clic en "💳 Pagar Ahora"');
        console.log('6. ¡Debería aparecer el modal de pago mejorado!');
        
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        conn.release();
        process.exit(0);
    }
}

createActiveOrder();