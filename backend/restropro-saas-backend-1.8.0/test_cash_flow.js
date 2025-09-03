const mysql = require('mysql2/promise');

async function testCashFlow() {
    const connection = await mysql.createConnection({
        host: 'localhost',
        user: 'root',
        password: '',
        database: 'restropro_saas'
    });

    try {
        console.log('🧪 PREPARANDO PRUEBA DE FLUJO DE CAJA...\n');

        const tenantId = 16;

        // 1. Limpiar datos anteriores
        console.log('🧹 Limpiando datos anteriores...');
        await connection.execute(`DELETE FROM invoices WHERE tenant_id = ?`, [tenantId]);
        await connection.execute(`DELETE FROM cash_registers WHERE tenant_id = ?`, [tenantId]);
        console.log('✅ Datos limpiados');

        // 2. Verificar estado inicial
        const [openRegisters] = await connection.execute(
            'SELECT COUNT(*) as count FROM cash_registers WHERE tenant_id = ? AND status = "open"',
            [tenantId]
        );
        const [invoices] = await connection.execute(
            'SELECT COUNT(*) as count FROM invoices WHERE tenant_id = ?',
            [tenantId]
        );

        console.log('\n📊 ESTADO INICIAL:');
        console.log(`- Cajas abiertas: ${openRegisters[0].count}`);
        console.log(`- Facturas: ${invoices[0].count}`);

        console.log('\n🎯 SISTEMA LISTO PARA PRUEBAS');
        console.log('\nPasos a seguir:');
        console.log('1. Inicia sesión como cajero (caja1@gmail.com)');
        console.log('2. Ve a "Registro de Caja"');
        console.log('3. Abre una nueva caja con balance inicial');
        console.log('4. Inicia sesión como mesero');
        console.log('5. Crea un pedido');
        console.log('6. Inicia sesión como cocinero');
        console.log('7. Prepara el pedido');
        console.log('8. Vuelve a iniciar como cajero');
        console.log('9. Cobra el pedido');
        console.log('10. Verifica que se refleje en caja');
        console.log('11. Cierra la caja');

    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await connection.end();
    }
}

testCashFlow();
