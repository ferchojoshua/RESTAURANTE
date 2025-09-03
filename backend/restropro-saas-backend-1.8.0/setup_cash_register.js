const mysql = require('mysql2/promise');

async function setupCashRegister() {
    const connection = await mysql.createConnection({
        host: 'localhost',
        user: 'root',
        password: '',
        database: 'restropro_saas'
    });

    try {
        console.log('🔧 CONFIGURANDO SISTEMA DE CAJA...\n');

        // 1. Crear tabla de cajas
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS cash_registers (
                id INT AUTO_INCREMENT PRIMARY KEY,
                tenant_id INT NOT NULL,
                opened_by VARCHAR(255) NOT NULL,
                opened_at DATETIME NOT NULL,
                opening_balance DECIMAL(10,2) NOT NULL DEFAULT 0,
                opening_notes TEXT,
                closed_by VARCHAR(255),
                closed_at DATETIME,
                closing_balance DECIMAL(10,2),
                closing_notes TEXT,
                status ENUM('open', 'closed') NOT NULL DEFAULT 'open',
                cash_sales DECIMAL(10,2) NOT NULL DEFAULT 0,
                card_sales DECIMAL(10,2) NOT NULL DEFAULT 0,
                total_orders INT NOT NULL DEFAULT 0,
                total_sales DECIMAL(10,2) NOT NULL DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                UNIQUE KEY unique_open_register (tenant_id, status),
                CONSTRAINT fk_cash_register_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);
        console.log('✅ Tabla cash_registers creada/actualizada');

        // 2. Verificar si la columna cash_register_id existe en invoices
        const [columns] = await connection.execute(`
            SELECT COLUMN_NAME 
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_SCHEMA = 'restropro_saas' 
            AND TABLE_NAME = 'invoices' 
            AND COLUMN_NAME = 'cash_register_id'
        `);

        if (columns.length === 0) {
            // La columna no existe, agregarla
            await connection.execute(`
                ALTER TABLE invoices 
                ADD COLUMN cash_register_id INT,
                ADD CONSTRAINT fk_invoice_cash_register 
                FOREIGN KEY (cash_register_id) REFERENCES cash_registers(id)
            `);
            console.log('✅ Columna cash_register_id agregada a invoices');
        } else {
            console.log('✅ Columna cash_register_id ya existe en invoices');
        }

        // 3. Cerrar cualquier caja que haya quedado abierta
        await connection.execute(`
            UPDATE cash_registers 
            SET 
                status = 'closed',
                closed_at = NOW(),
                closing_balance = opening_balance + cash_sales,
                closing_notes = 'Cerrado automáticamente por sistema'
            WHERE status = 'open'
        `);
        console.log('✅ Cajas antiguas cerradas');

        // 4. Verificar configuración
        const [openRegisters] = await connection.execute(
            'SELECT COUNT(*) as count FROM cash_registers WHERE status = "open"'
        );
        console.log(`\n📊 ESTADO ACTUAL:`);
        console.log(`- Cajas abiertas: ${openRegisters[0].count}`);

        console.log('\n✅ SISTEMA DE CAJA CONFIGURADO CORRECTAMENTE');
        console.log('Ahora puedes:');
        console.log('1. Abrir una nueva caja');
        console.log('2. Registrar ventas');
        console.log('3. Cerrar caja al final del día');

    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await connection.end();
    }
}

setupCashRegister();