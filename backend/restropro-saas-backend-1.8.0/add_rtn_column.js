require('dotenv').config();
const { getMySqlPromiseConnection } = require('./src/config/mysql.db');

async function addRtnColumn() {
  let conn;
  try {
    conn = await getMySqlPromiseConnection();
    console.log('Conexión establecida.');

    console.log('Verificando si la columna "rtn" ya existe en "store_details"...');
    const [columns] = await conn.query("SHOW COLUMNS FROM `store_details` LIKE 'rtn';");

    if (columns.length > 0) {
      console.log('La columna "rtn" ya existe en la tabla "store_details". No se requiere ninguna acción.');
    } else {
      console.log('La columna "rtn" no existe. Agregándola...');
      const alterQuery = "ALTER TABLE `store_details` ADD COLUMN `rtn` VARCHAR(255) NULL DEFAULT NULL AFTER `unique_id`;";
      await conn.query(alterQuery);
      console.log('Columna "rtn" agregada exitosamente a la tabla "store_details".');
    }
  } catch (error) {
    console.error('Error al modificar la tabla "store_details":', error);
  } finally {
    if (conn) {
      conn.release();
      console.log('Conexión liberada.');
    }
    // Cierra el proceso para que no se quede colgado
    process.exit();
  }
}

addRtnColumn();
