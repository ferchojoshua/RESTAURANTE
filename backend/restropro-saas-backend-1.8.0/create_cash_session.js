require('dotenv').config({});
const { getMySqlPromiseConnection } = require('./src/config/mysql.db');

async function createCashSession() {
    const conn = await getMySqlPromiseConnection();
    
    try {
        console.log('=== 💰 CREANDO SESIÓN DE CAJA ACTIVA ===');
        
        // 1. Cerrar sesiones anteriores
        await conn.query(`
            UPDATE cash_register_sessions 
            SET status = 'closed', closed_at = NOW() 
            WHERE tenant_id = 16 AND status = 'open'
        `);
        console.log('✅ Sesiones anteriores cerradas');
        
        // 2. Crear nueva sesión activa (usar user_id = 1)
        const [sessionResult] = await conn.query(`
            INSERT INTO cash_register_sessions (tenant_id, user_id, opening_balance, status, created_by)
            VALUES (16, 1, 1000.00, 'open', 'admin@local.test')
        `);
        
        const sessionId = sessionResult.insertId;
        console.log('✅ Nueva sesión de caja creada con ID:', sessionId);
        console.log('✅ Balance inicial: $1000.00');
        console.log('✅ User ID: 1');
        
        // 3. Verificar que se creó correctamente
        const [verification] = await conn.query('SELECT * FROM cash_register_sessions WHERE id = ?', [sessionId]);
        console.log('✅ Verificación - Status:', verification[0].status);
        
        console.log('\n🎯 PERFECTO! AHORA PRUEBA EL PAGO:');
        console.log('1. Ve al modal de pago que ya tienes abierto');
        console.log('2. Selecciona "Efectivo"');
        console.log('3. Ingresa $200 (o usa botón rápido)');
        console.log('4. Haz clic en "Confirmar pago"');
        console.log('5. ¡Ahora SÍ debería funcionar perfectamente!');
        console.log('6. Debería mostrar: "Pago exitoso" + "Vuelto: $75.00"');
        
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        conn.release();
        process.exit(0);
    }
}

createCashSession();