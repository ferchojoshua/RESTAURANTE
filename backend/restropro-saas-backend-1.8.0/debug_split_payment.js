require('dotenv').config({});
const { getMySqlPromiseConnection } = require('./src/config/mysql.db');

async function debugSplitPayment() {
    const conn = await getMySqlPromiseConnection();
    
    try {
        console.log('=== 🔍 DIAGNOSTICANDO ERROR DE PAGO ===');
        
        // 1. Verificar estructura de tabla invoices
        console.log('\n📋 Estructura de tabla invoices:');
        const [invoiceColumns] = await conn.query('DESCRIBE invoices');
        console.log('Columnas disponibles:');
        invoiceColumns.forEach(col => console.log(`  - ${col.Field}: ${col.Type}`));
        
        // 2. Verificar split bill que vamos a pagar
        console.log('\n💳 Split bill a pagar (ID: 34):');
        const [splitBill] = await conn.query('SELECT * FROM split_bills WHERE id = 34');
        if (splitBill.length > 0) {
            console.log('  - ID:', splitBill[0].id);
            console.log('  - Nombre:', splitBill[0].split_name);
            console.log('  - Status:', splitBill[0].status);
            console.log('  - Total:', splitBill[0].total_amount);
        } else {
            console.log('  ❌ Split bill no encontrada');
        }
        
        // 3. Verificar sesión de caja activa
        console.log('\n💰 Sesión de caja activa:');
        const [cashSession] = await conn.query('SELECT * FROM cash_register_sessions WHERE tenant_id = 16 AND status = "open"');
        if (cashSession.length > 0) {
            console.log('  ✅ Sesión activa ID:', cashSession[0].id);
        } else {
            console.log('  ❌ No hay sesión de caja abierta');
        }
        
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        conn.release();
        process.exit(0);
    }
}

debugSplitPayment();

