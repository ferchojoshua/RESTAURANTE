require('dotenv').config({});
const { getMySqlPromiseConnection } = require('./src/config/mysql.db');

async function debugPaymentError() {
    const conn = await getMySqlPromiseConnection();
    
    try {
        console.log('=== 🔍 DIAGNOSTICANDO ERROR DE PAGO ===');
        
        // 1. Verificar estructura de todas las tablas involucradas en el pago
        const tables = ['invoices', 'split_bills', 'cash_register_transactions'];
        
        for (const table of tables) {
            console.log(`\n📋 Estructura de ${table}:`);
            try {
                const [columns] = await conn.query(`DESCRIBE ${table}`);
                columns.forEach(col => {
                    const autoIncrement = col.Extra.includes('auto_increment') ? ' (AUTO_INCREMENT)' : '';
                    const nullable = col.Null === 'YES' ? ' (NULL)' : ' (NOT NULL)';
                    const defaultVal = col.Default ? ` DEFAULT: ${col.Default}` : '';
                    console.log(`  - ${col.Field}: ${col.Type}${nullable}${autoIncrement}${defaultVal}`);
                });
            } catch (error) {
                console.log(`  ❌ Error verificando ${table}:`, error.message);
            }
        }
        
        // 2. Verificar payment_types disponibles
        console.log('\n💳 Payment types disponibles:');
        const [paymentTypes] = await conn.query('SELECT id, title FROM payment_types WHERE tenant_id = 16');
        paymentTypes.forEach(pt => {
            console.log(`  - ID: ${pt.id}, Título: ${pt.title}`);
        });
        
        // 3. Simular el proceso de pago paso a paso
        console.log('\n🧪 Simulando proceso de pago...');
        
        // Obtener split bill
        const [splitBill] = await conn.query('SELECT * FROM split_bills WHERE id = 34 AND tenant_id = 16');
        if (splitBill.length === 0) {
            console.log('❌ Split bill no encontrada');
            return;
        }
        
        console.log('✅ Split bill encontrada:', splitBill[0].split_name);
        
        // Verificar sesión de caja
        const [cashSession] = await conn.query('SELECT * FROM cash_register_sessions WHERE tenant_id = 16 AND status = "open"');
        if (cashSession.length === 0) {
            console.log('❌ No hay sesión de caja abierta');
            return;
        }
        
        console.log('✅ Sesión de caja activa ID:', cashSession[0].id);
        
        // Intentar crear invoice manualmente
        console.log('\n📄 Intentando crear invoice...');
        const paymentTypeId = paymentTypes.length > 0 ? paymentTypes[0].id : 1;
        
        try {
            const [invoiceResult] = await conn.query(`
                INSERT INTO invoices (sub_total, tax_total, service_charge_total, total, payment_type_id, tenant_id, cash_session_id)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, [splitBill[0].net_amount, splitBill[0].tax_amount, splitBill[0].service_charge_amount, splitBill[0].total_amount, paymentTypeId, 16, cashSession[0].id]);
            
            console.log('✅ Invoice creada exitosamente con ID:', invoiceResult.insertId);
            
            // Limpiar - eliminar el invoice de prueba
            await conn.query('DELETE FROM invoices WHERE id = ?', [invoiceResult.insertId]);
            console.log('✅ Invoice de prueba eliminada');
            
        } catch (error) {
            console.log('❌ ERROR creando invoice:', error.message);
            console.log('   SQL State:', error.sqlState);
            console.log('   Error Code:', error.errno);
        }
        
    } catch (error) {
        console.error('❌ Error general:', error);
    } finally {
        conn.release();
        process.exit(0);
    }
}

debugPaymentError();
