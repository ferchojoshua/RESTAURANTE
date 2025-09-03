require('dotenv').config();
const { getMySqlPromiseConnection } = require('./src/config/mysql.db');

async function checkOrderItemsStructure() {
  let conn;
  try {
    conn = await getMySqlPromiseConnection();
    console.log('Conexión establecida.');

    console.log('Estructura de la tabla order_items:');
    const [columns] = await conn.query("DESCRIBE order_items;");
    console.table(columns);

    console.log('\nPrimeros 5 registros de order_items:');
    const [rows] = await conn.query("SELECT * FROM order_items LIMIT 5;");
    console.table(rows);

  } catch (error) {
    console.error('Error:', error);
  } finally {
    if (conn) {
      conn.release();
      console.log('Conexión liberada.');
    }
  }
}

checkOrderItemsStructure();
