/**
 * Script para añadir la columna usb_printer_name a la tabla printer_stations
 */
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

// Cargar variables de entorno
dotenv.config();

async function main() {
  console.log('Iniciando la actualización de la tabla printer_stations...');
  
  // Crear conexión a la base de datos
  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  
  try {
    // Verificar si la columna ya existe
    const [columns] = await conn.query(`
      SHOW COLUMNS FROM printer_stations LIKE 'usb_printer_name'
    `);
    
    if (columns.length > 0) {
      console.log('La columna usb_printer_name ya existe en la tabla printer_stations.');
      return;
    }
    
    // Añadir la columna usb_printer_name
    await conn.query(`
      ALTER TABLE printer_stations 
      ADD COLUMN usb_printer_name VARCHAR(255) NULL DEFAULT NULL AFTER connection_type
    `);
    
    console.log('Columna usb_printer_name añadida correctamente a la tabla printer_stations.');
    
    // Actualizar las estaciones existentes para usar el tipo de conexión 'network'
    await conn.query(`
      UPDATE printer_stations 
      SET connection_type = 'network' 
      WHERE connection_type IS NULL
    `);
    
    console.log('Estaciones existentes actualizadas para usar el tipo de conexión "network".');
    
  } catch (error) {
    console.error('Error al actualizar la tabla printer_stations:', error);
    process.exit(1);
  } finally {
    await conn.end();
    console.log('Proceso completado.');
  }
}

// Ejecutar el script
main().catch(console.error);
