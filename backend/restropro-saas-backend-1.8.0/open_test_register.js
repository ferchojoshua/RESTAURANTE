const mysql = require('mysql2/promise');

async function openTestRegister() {
    const connection = await mysql.createConnection({
        host: 'localhost',
        user: 'root',
        password: '',
        database: 'restropro_saas'
    });

    try {
        console.log('🔧 ABRIENDO CAJA DE PRUEBA...\n');

        const tenantId = 16;
        const openedBy = 'caja1@gmail.com';

        // 1. Cerrar cualquier caja que esté abierta
        await connection.execute(`
            UPDATE cash_registers 
            SET 
                status = 'closed',
                closed_at = NOW(),
                closing_balance = opening_balance + IFNULL(
                    (SELECT SUM(total) 
                     FROM invoices 
                     WHERE cash_register_id = cash_registers.id),
                    0
                ),
                closing_notes = 'Cerrado automáticamente por sistema'
            WHERE tenant_id = ? AND status = 'open'
        `, [tenantId]);
        console.log('✅ Cajas anteriores cerradas');

        // 2. Abrir nueva caja
        const [result] = await connection.execute(`
            INSERT INTO cash_registers (
                tenant_id, opened_by, opened_at, opening_balance, opening_notes, status
            ) VALUES (?, ?, NOW(), ?, ?, 'open')
        `, [tenantId, openedBy, 100.00, 'Caja de prueba']);
        console.log('✅ Nueva caja abierta con ID:', result.insertId);

        // 3. Verificar estado
        const [registers] = await connection.execute(`
            SELECT id, opened_by, opened_at, status, opening_balance
            FROM cash_registers 
            WHERE tenant_id = ? AND status = 'open'
        `, [tenantId]);

        console.log('\n📊 ESTADO ACTUAL:');
        console.log('- Cajas abiertas:', registers.length);
        if (registers.length > 0) {
            console.log('- ID:', registers[0].id);
            console.log('- Cajero:', registers[0].opened_by);
            console.log('- Apertura:', registers[0].opened_at);
            console.log('- Balance:', registers[0].opening_balance);
        }

        console.log('\n✅ CAJA LISTA PARA PRUEBAS');
        console.log('1. Refresca la página de caja');
        console.log('2. Intenta hacer un pago');

    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await connection.end();
    }
}

openTestRegister();
