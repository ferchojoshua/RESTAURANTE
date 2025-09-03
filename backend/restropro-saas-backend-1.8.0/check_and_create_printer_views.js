const mysql = require('mysql2/promise');
require('dotenv').config();

async function checkAndCreatePrinterViews() {
  let connection;
  
  try {
    connection = await mysql.createConnection(process.env.DATABASE_URL);
    console.log('Conectado a la base de datos');
    
    // Verificar si la vista printer_assignments_detailed existe
    const [viewCheck] = await connection.query(`
      SELECT COUNT(*) as count 
      FROM information_schema.views 
      WHERE table_schema = DATABASE() 
      AND table_name = 'printer_assignments_detailed'
    `);
    
    const viewExists = viewCheck[0].count > 0;
    
    if (!viewExists) {
      console.log('La vista printer_assignments_detailed no existe. Creándola...');
      
      // Crear la vista printer_assignments_detailed
      await connection.query(`
        CREATE VIEW printer_assignments_detailed AS
        SELECT 
          pa.id,
          pa.tenant_id,
          pa.category_id,
          pa.printer_station_id,
          pa.print_on_order,
          pa.print_on_complete,
          pa.priority,
          pa.created_at,
          pa.updated_at,
          c.name as category_title,
          ps.station_name as station_name
        FROM printer_assignments pa
        JOIN categories c ON pa.category_id = c.id AND pa.tenant_id = c.tenant_id
        JOIN printer_stations ps ON pa.printer_station_id = ps.id AND pa.tenant_id = ps.tenant_id
      `);
      
      console.log('Vista printer_assignments_detailed creada correctamente');
    } else {
      console.log('La vista printer_assignments_detailed ya existe');
    }
    
    // Verificar si la tabla printer_assignments existe
    const [tableCheck] = await connection.query(`
      SELECT COUNT(*) as count 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name = 'printer_assignments'
    `);
    
    const tableExists = tableCheck[0].count > 0;
    
    if (!tableExists) {
      console.log('La tabla printer_assignments no existe. Creándola...');
      
      // Crear la tabla printer_assignments sin restricciones de clave foránea
      await connection.query(`
        CREATE TABLE printer_assignments (
          id INT AUTO_INCREMENT PRIMARY KEY,
          tenant_id INT NOT NULL,
          category_id INT NOT NULL,
          printer_station_id INT NOT NULL,
          print_on_order BOOLEAN DEFAULT TRUE,
          print_on_complete BOOLEAN DEFAULT FALSE,
          priority INT DEFAULT 1,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE KEY unique_category_assignment (tenant_id, category_id),
          INDEX idx_tenant_category (tenant_id, category_id),
          INDEX idx_tenant_station (tenant_id, printer_station_id)
        )
      `);
      
      console.log('Tabla printer_assignments creada correctamente');
    } else {
      console.log('La tabla printer_assignments ya existe');
    }
    
    console.log('Proceso completado correctamente');
    
  } catch (error) {
    console.error('Error:', error);
    
    // Si el error es por permisos de information_schema, intentamos un enfoque alternativo
    if (error.message.includes('information_schema')) {
      console.log('No se puede acceder a information_schema. Intentando enfoque alternativo...');
      
      try {
        // Intentar crear la vista directamente y manejar el error si ya existe
        await connection.query(`
          CREATE OR REPLACE VIEW printer_assignments_detailed AS
          SELECT 
            pa.id,
            pa.tenant_id,
            pa.category_id,
            pa.printer_station_id,
            pa.print_on_order,
            pa.print_on_complete,
            pa.priority,
            pa.created_at,
            pa.updated_at,
            c.name as category_title,
            ps.station_name as station_name
          FROM printer_assignments pa
          JOIN categories c ON pa.category_id = c.id AND pa.tenant_id = c.tenant_id
          JOIN printer_stations ps ON pa.printer_station_id = ps.id AND pa.tenant_id = ps.tenant_id
        `);
        
        console.log('Vista printer_assignments_detailed creada o reemplazada correctamente');
        
        // Intentar crear la tabla directamente
        try {
          await connection.query(`
            CREATE TABLE IF NOT EXISTS printer_assignments (
              id INT AUTO_INCREMENT PRIMARY KEY,
              tenant_id INT NOT NULL,
              category_id INT NOT NULL,
              printer_station_id INT NOT NULL,
              print_on_order BOOLEAN DEFAULT TRUE,
              print_on_complete BOOLEAN DEFAULT FALSE,
              priority INT DEFAULT 1,
              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
              updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
              UNIQUE KEY unique_category_assignment (tenant_id, category_id),
              INDEX idx_tenant_category (tenant_id, category_id),
              INDEX idx_tenant_station (tenant_id, printer_station_id)
            )
          `);
          
          console.log('Tabla printer_assignments creada correctamente (o ya existía)');
        } catch (tableError) {
          console.error('Error al crear la tabla:', tableError);
        }
        
      } catch (viewError) {
        console.error('Error al crear la vista:', viewError);
      }
    }
  } finally {
    if (connection) {
      await connection.end();
      console.log('Conexión cerrada');
    }
  }
}

checkAndCreatePrinterViews();
