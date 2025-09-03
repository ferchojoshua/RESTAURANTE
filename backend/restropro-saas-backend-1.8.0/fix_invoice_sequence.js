const mysql = require('mysql2/promise');

async function fixInvoiceSequence() {
    const connection = await mysql.createConnection({
        host: 'localhost',
        user: 'root',
        password: '',
        database: 'restropro_saas'
    });

    try {
        console.log('🔧 CORRIGIENDO SECUENCIA DE FACTURAS...\n');

        const tenantId = 16;

        // 1. Obtener el máximo ID de facturas
        const [maxInvoice] = await connection.execute(`
            SELECT MAX(id) as max_id 
            FROM invoices 
            WHERE tenant_id = ?
        `, [tenantId]);
        
        const nextId = (maxInvoice[0]?.max_id || 0) + 1;
        console.log('✅ Próximo ID de factura:', nextId);

        // 2. Insertar o actualizar la secuencia
        await connection.execute(`
            INSERT INTO invoice_sequences (sequence_no, tenant_id) 
            VALUES (?, ?) 
            ON DUPLICATE KEY UPDATE sequence_no = VALUES(sequence_no)
        `, [nextId, tenantId]);
        console.log('✅ Secuencia actualizada');

        // 3. Verificar
        const [sequence] = await connection.execute(`
            SELECT sequence_no 
            FROM invoice_sequences 
            WHERE tenant_id = ?
        `, [tenantId]);

        console.log('\n📊 ESTADO ACTUAL:');
        console.log('- Secuencia actual:', sequence[0]?.sequence_no);
        console.log('- Tenant ID:', tenantId);

        console.log('\n✅ SECUENCIA LISTA');
        console.log('1. Intenta hacer un pago');
        console.log('2. Debería crear la factura correctamente');

    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await connection.end();
    }
}

fixInvoiceSequence();
