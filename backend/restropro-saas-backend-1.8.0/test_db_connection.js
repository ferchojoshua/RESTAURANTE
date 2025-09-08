/**
 * Script para probar la conexión a la base de datos remota
 */

require('dotenv').config();
const mysql = require('mysql2/promise');

// Extraer la URL de conexión del archivo .env
const DATABASE_URL = process.env.DATABASE_URL;

console.log('🔍 Probando conexión a la base de datos...');
console.log(`URL de conexión: ${DATABASE_URL}`);

// Función para probar la conexión
async function testConnection() {
  let connection;
  
  try {
    // Crear conexión
    connection = await mysql.createConnection(DATABASE_URL);
    
    console.log('✅ Conexión exitosa a la base de datos!');
    
    // Probar una consulta simple
    const [rows] = await connection.execute('SELECT 1 as test');
    console.log('✅ Consulta de prueba exitosa:', rows);
    
    // Listar las tablas de la base de datos
    console.log('📋 Listando tablas de la base de datos:');
    const [tables] = await connection.execute('SHOW TABLES');
    
    if (tables.length === 0) {
      console.log('⚠️ No se encontraron tablas en la base de datos.');
    } else {
      tables.forEach(table => {
        const tableName = Object.values(table)[0];
        console.log(`  - ${tableName}`);
      });
    }
    
    return true;
  } catch (error) {
    console.error('❌ Error al conectar a la base de datos:');
    console.error(error.message);
    
    // Sugerencias basadas en el error
    if (error.code === 'ECONNREFUSED') {
      console.log('\n📌 Sugerencias:');
      console.log('1. Verifique que el servidor MySQL esté en ejecución');
      console.log('2. Verifique que la IP y el puerto sean correctos');
      console.log('3. Verifique que el firewall permita conexiones al puerto 3306');
    } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.log('\n📌 Sugerencias:');
      console.log('1. Verifique que el nombre de usuario y contraseña sean correctos');
      console.log('2. Verifique que el usuario tenga permisos para conectarse desde esta IP');
    } else if (error.code === 'ER_BAD_DB_ERROR') {
      console.log('\n📌 Sugerencias:');
      console.log('1. Verifique que la base de datos exista');
      console.log('2. Verifique que el usuario tenga permisos para acceder a esta base de datos');
    }
    
    return false;
  } finally {
    if (connection) {
      await connection.end();
      console.log('🔌 Conexión cerrada');
    }
  }
}

// Ejecutar la prueba
testConnection()
  .then(success => {
    if (success) {
      console.log('\n✅ La conexión a la base de datos está configurada correctamente.');
    } else {
      console.log('\n❌ No se pudo conectar a la base de datos. Revise la configuración.');
    }
  })
  .catch(err => {
    console.error('Error inesperado:', err);
  });