require('dotenv').config();
const { getMySqlPromiseConnection } = require('./src/config/mysql.db');

async function setupSplitBillsTables() {
  let conn;
  try {
    conn = await getMySqlPromiseConnection();
    console.log('Conexión establecida.');

    console.log('Creando tabla split_bills...');
    await conn.query(`
      CREATE TABLE IF NOT EXISTS split_bills (
        id INT AUTO_INCREMENT PRIMARY KEY,
        split_name VARCHAR(255) NOT NULL,
        order_ids JSON NOT NULL,
        total_amount DECIMAL(10,2) DEFAULT 0.00,
        status ENUM('pending', 'paid', 'cancelled') DEFAULT 'pending',
        payment_type INT NULL,
        amount_received DECIMAL(10,2) NULL,
        change_amount DECIMAL(10,2) DEFAULT 0.00,
        created_by INT NOT NULL,
        paid_by INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        paid_at TIMESTAMP NULL,
        tenant_id INT NOT NULL,
        INDEX idx_tenant_id (tenant_id),
        INDEX idx_status (status),
        INDEX idx_created_by (created_by),
        INDEX idx_paid_by (paid_by)
      ) ENGINE=InnoDB;
    `);

    console.log('Creando tabla split_bill_items...');
    await conn.query(`
      CREATE TABLE IF NOT EXISTS split_bill_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        split_bill_id INT NOT NULL,
        original_order_item_id INT NOT NULL,
        item_id INT NOT NULL,
        variant_id INT NULL,
        quantity INT NOT NULL DEFAULT 1,
        price DECIMAL(10,2) NOT NULL,
        total DECIMAL(10,2) NOT NULL,
        tenant_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_split_bill_id (split_bill_id),
        INDEX idx_original_order_item_id (original_order_item_id),
        INDEX idx_tenant_id (tenant_id),
        FOREIGN KEY (split_bill_id) REFERENCES split_bills(id) ON DELETE CASCADE
      ) ENGINE=InnoDB;
    `);

    console.log('Tablas de split bills creadas exitosamente.');

  } catch (error) {
    console.error('Error al crear las tablas:', error);
  } finally {
    if (conn) {
      conn.release();
      console.log('Conexión liberada.');
    }
  }
}

setupSplitBillsTables();

