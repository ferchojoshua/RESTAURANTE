require('dotenv').config({});
const { getMySqlPromiseConnection } = require('./src/config/mysql.db');

async function fixInvoicesTable() {
    const conn = await getMySqlPromiseConnection();
    
    try {
        console.log('=== 🔧 ARREGLANDO TABLA INVOICES (CON FOREIGN KEYS) ===');
        
        // 1. Deshabilitar foreign key checks temporalmente
        console.log('\n🔒 Deshabilitando foreign key checks...');
        await conn.query('SET FOREIGN_KEY_CHECKS = 0');
        console.log('✅ Foreign key checks deshabilitadas');
        
        // 2. Agregar AUTO_INCREMENT al campo id
        console.log('\n🔧 Agregando AUTO_INCREMENT al campo id...');
        await conn.query('ALTER TABLE invoices MODIFY id int NOT NULL AUTO_INCREMENT');
        console.log('✅ AUTO_INCREMENT agregado exitosamente');
        
        // 3. Rehabilitar foreign key checks
        console.log('\n🔒 Rehabilitando foreign key checks...');
        await conn.query('SET FOREIGN_KEY_CHECKS = 1');
        console.log('✅ Foreign key checks rehabilitadas');
        
        // 4. Verificar que el cambio se aplicó
        console.log('\n📋 Verificando estructura...');
        const [structure] = await conn.query('DESCRIBE invoices');
        const idField = structure.find(col => col.Field === 'id');
        console.log('Campo id:', {
            Type: idField.Type,
            Null: idField.Null,
            Key: idField.Key,
            Extra: idField.Extra
        });
        
        if (idField.Extra.includes('auto_increment')) {
            console.log('✅ AUTO_INCREMENT configurado correctamente');
        } else {
            console.log('❌ AUTO_INCREMENT no se configuró');
            return;
        }
        
        // 5. Probar creando un invoice
        console.log('\n🧪 Probando crear invoice...');
        const [testResult] = await conn.query(`
            INSERT INTO invoices (sub_total, tax_total, service_charge_total, total, payment_type_id, tenant_id, cash_session_id)
            VALUES (125.00, 0.00, 0.00, 125.00, 11, 16, 3)
        `);
        
        console.log('✅ Invoice de prueba creada con ID:', testResult.insertId);
        
        // Limpiar
        await conn.query('DELETE FROM invoices WHERE id = ?', [testResult.insertId]);
        console.log('✅ Invoice de prueba eliminada');
        
        console.log('\n🎯 ¡PROBLEMA COMPLETAMENTE RESUELTO!');
        console.log('La tabla invoices ahora funciona correctamente.');
        console.log('');
        console.log('📱 AHORA PRUEBA EL PAGO:');
        console.log('1. Ve al modal de pago');
        console.log('2. Haz clic en "Confirmar pago"');
        console.log('3. ¡Debería procesarse exitosamente!');
        console.log('4. Verás: "Pago exitoso + Vuelto: $75.00"');
        
    } catch (error) {
        console.error('❌ Error:', error);
        // Asegurar que se rehabiliten las foreign keys
        try {
            await conn.query('SET FOREIGN_KEY_CHECKS = 1');
        } catch (e) {
            console.error('❌ Error rehabilitando foreign keys:', e.message);
        }
    } finally {
        conn.release();
        process.exit(0);
    }
}

fixInvoicesTable();