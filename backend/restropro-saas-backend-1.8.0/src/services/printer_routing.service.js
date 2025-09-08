const { getMySqlPromiseConnection } = require("../config/mysql.db");

// Helper function to execute queries
const query = async (sql, params) => {
    const conn = await getMySqlPromiseConnection();
    try {
        const [result] = await conn.query(sql, params);
        return result;
    } finally {
        conn.release();
    }
};

// Función auxiliar para convertir claves de camelCase a snake_case
const toSnakeCase = (obj) => {
    if (obj === null || typeof obj !== 'object') {
        return obj;
    }

    if (Array.isArray(obj)) {
        return obj.map(toSnakeCase);
    }

    return Object.keys(obj).reduce((acc, key) => {
        const snakeKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
        acc[snakeKey] = toSnakeCase(obj[key]);
        return acc;
    }, {});
};

// Función para mapear y limpiar los datos de la estación a la estructura de la DB
const mapStationDataToDB = (stationData) => {
    const snakeCaseData = toSnakeCase(stationData);
    const dbFields = {};

    // Mapeo explícito para asegurar que solo los campos deseados se persistan
    if (snakeCaseData.station_name !== undefined) dbFields.station_name = snakeCaseData.station_name;
    if (snakeCaseData.station_type !== undefined) dbFields.station_type = snakeCaseData.station_type;
    if (snakeCaseData.connection_type !== undefined) dbFields.connection_type = snakeCaseData.connection_type;
    if (snakeCaseData.printer_name !== undefined) dbFields.printer_name = snakeCaseData.printer_name;
    if (snakeCaseData.printer_ip !== undefined) dbFields.printer_ip = snakeCaseData.printer_ip;
    if (snakeCaseData.printer_port !== undefined) dbFields.printer_port = snakeCaseData.printer_port;
    if (snakeCaseData.usb_printer_name !== undefined) dbFields.usb_printer_name = snakeCaseData.usb_printer_name;
    if (snakeCaseData.printer_type !== undefined) dbFields.printer_type = snakeCaseData.printer_type;
    // Asegurar que is_active y is_default sean booleanos (0 o 1)
    if (snakeCaseData.is_active !== undefined) dbFields.is_active = snakeCaseData.is_active ? 1 : 0;
    if (snakeCaseData.is_default !== undefined) dbFields.is_default = snakeCaseData.is_default ? 1 : 0;
    
    // Nuevos campos del frontend si no existen en el backend aún, se ignorarán
    // Esto es solo para ser más robusto, los campos aquí deberían estar en la DB
    if (snakeCaseData.print_header !== undefined) dbFields.print_header = snakeCaseData.print_header ? 1 : 0;
    if (snakeCaseData.print_footer !== undefined) dbFields.print_footer = snakeCaseData.print_footer ? 1 : 0;
    if (snakeCaseData.header_text !== undefined) dbFields.header_text = snakeCaseData.header_text;
    if (snakeCaseData.footer_text !== undefined) dbFields.footer_text = snakeCaseData.footer_text;
    if (snakeCaseData.paper_width !== undefined) dbFields.paper_width = snakeCaseData.paper_width;
    if (snakeCaseData.font_size !== undefined) dbFields.font_size = snakeCaseData.font_size;


    return dbFields;
};

// Obtener todas las estaciones de impresora
const getPrinterStationsDB = async (tenantId) => {
    try {
        const sql = `SELECT * FROM printer_stations WHERE tenant_id = ? ORDER BY created_at DESC`;
        const stations = await query(sql, [tenantId]);
        return stations;
    } catch (error) {
        console.error('Error al obtener estaciones de impresora:', error);
        throw error;
    }
};

// Crear nueva estación de impresora
const createPrinterStationDB = async (tenantId, stationData) => {
    try {
        const dbStationData = mapStationDataToDB(stationData);

        const sql = `
            INSERT INTO printer_stations (
                tenant_id, station_name, station_type, connection_type,
                printer_name, printer_ip, printer_port, usb_printer_name,
                printer_type, is_active, is_default, 
                print_header, print_footer, header_text, footer_text, paper_width, font_size,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
        `;

        const result = await query(sql, [
            tenantId,
            dbStationData.station_name,
            dbStationData.station_type,
            dbStationData.connection_type,
            dbStationData.printer_name,
            dbStationData.printer_ip,
            dbStationData.printer_port,
            dbStationData.usb_printer_name,
            dbStationData.printer_type,
            dbStationData.is_active,
            dbStationData.is_default,
            dbStationData.print_header,
            dbStationData.print_footer,
            dbStationData.header_text,
            dbStationData.footer_text,
            dbStationData.paper_width,
            dbStationData.font_size,
        ]);

        return result.insertId;
    } catch (error) {
        console.error('Error al crear estación de impresora:', error);
        throw error;
    }
};

// Actualizar estación de impresora
const updatePrinterStationDB = async (tenantId, stationId, stationData) => {
    try {
        const dbStationData = mapStationDataToDB(stationData);

        const sql = `
            UPDATE printer_stations SET
                station_name = ?, station_type = ?, connection_type = ?,
                printer_name = ?, printer_ip = ?, printer_port = ?,
                usb_printer_name = ?, printer_type = ?, is_active = ?,
                is_default = ?, print_header = ?, print_footer = ?, 
                header_text = ?, footer_text = ?, paper_width = ?, font_size = ?,
                updated_at = NOW()
            WHERE id = ? AND tenant_id = ?
        `;

        const result = await query(sql, [
            dbStationData.station_name,
            dbStationData.station_type,
            dbStationData.connection_type,
            dbStationData.printer_name,
            dbStationData.printer_ip,
            dbStationData.printer_port,
            dbStationData.usb_printer_name,
            dbStationData.printer_type,
            dbStationData.is_active,
            dbStationData.is_default,
            dbStationData.print_header,
            dbStationData.print_footer,
            dbStationData.header_text,
            dbStationData.footer_text,
            dbStationData.paper_width,
            dbStationData.font_size,
            stationId,
            tenantId
        ]);

        return result.affectedRows > 0;
    } catch (error) {
        console.error('Error al actualizar estación de impresora:', error);
        throw error;
    }
};

// Eliminar estación de impresora
const deletePrinterStationDB = async (tenantId, stationId) => {
    try {
        const sql = `DELETE FROM printer_stations WHERE id = ? AND tenant_id = ?`;
        const result = await query(sql, [stationId, tenantId]);
        return result.affectedRows > 0;
    } catch (error) {
        console.error('Error al eliminar estación de impresora:', error);
        throw error;
    }
};

// Obtener asignaciones de categorías
const getCategoryAssignmentsDB = async (tenantId) => {
    try {
        // Crear tabla si no existe - CORREGIDA: agregar columna station_id faltante
        const createTableSql = `
            CREATE TABLE IF NOT EXISTS category_printer_assignments (
                id INT AUTO_INCREMENT PRIMARY KEY,
                tenant_id INT NOT NULL,
                category_id INT NOT NULL,
                station_id INT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                UNIQUE KEY unique_category_assignment (tenant_id, category_id)
            )
        `;
        await query(createTableSql);
        
        // Verificar si la columna station_id existe, si no, agregarla
        const checkColumnSql = `
            SELECT COLUMN_NAME 
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_NAME = 'category_printer_assignments' 
            AND COLUMN_NAME = 'station_id'
            AND TABLE_SCHEMA = DATABASE()
        `;
        const columnExists = await query(checkColumnSql);
        
        if (columnExists.length === 0) {
            console.log('⚠️ Agregando columna station_id faltante...');
            const addColumnSql = `
                ALTER TABLE category_printer_assignments 
                ADD COLUMN station_id INT NOT NULL DEFAULT 1
            `;
            await query(addColumnSql);
            console.log('✅ Columna station_id agregada exitosamente');
        }

        const sql = `
            SELECT cpa.*, ps.station_name, c.title as category_name 
            FROM category_printer_assignments cpa
            LEFT JOIN printer_stations ps ON cpa.station_id = ps.id
            LEFT JOIN categories c ON cpa.category_id = c.id
            WHERE cpa.tenant_id = ?
        `;
        const assignments = await query(sql, [tenantId]);
        return assignments;
    } catch (error) {
        console.error('Error al obtener asignaciones de categorías:', error);
        throw error;
    }
};

// Establecer asignación de categoría
const setCategoryAssignmentDB = async (tenantId, categoryId, stationId) => {
    try {
        const sql = `
            INSERT INTO category_printer_assignments (tenant_id, category_id, station_id)
            VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE station_id = VALUES(station_id), updated_at = NOW()
        `;
        const result = await query(sql, [tenantId, categoryId, stationId]);
        return result.insertId || result.affectedRows > 0;
    } catch (error) {
        console.error('Error al establecer asignación de categoría:', error);
        throw error;
    }
};

// Eliminar asignación de categoría
const removeCategoryAssignmentDB = async (tenantId, categoryId) => {
    try {
        const sql = `DELETE FROM category_printer_assignments WHERE tenant_id = ? AND category_id = ?`;
        const result = await query(sql, [tenantId, categoryId]);
        return result.affectedRows > 0;
    } catch (error) {
        console.error('Error al eliminar asignación de categoría:', error);
        throw error;
    }
};

// Crear trabajos de impresión para una orden
const createPrintJobsForOrderDB = async (tenantId, orderData) => {
    try {
        // Crear tabla de trabajos de impresión si no existe
        const createTableSql = `
            CREATE TABLE IF NOT EXISTS print_jobs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                tenant_id INT NOT NULL,
                order_id INT,
                printer_station_id INT NOT NULL,
                printer_name VARCHAR(255),
                content TEXT NOT NULL,
                status ENUM('pending', 'printing', 'completed', 'failed') DEFAULT 'pending',
                error_message TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (printer_station_id) REFERENCES printer_stations(id) ON DELETE CASCADE
            )
        `;
        await query(createTableSql);

        const { orderId, items, customerInfo, total, orderType } = orderData;
        const jobs = [];

        // Obtener estaciones activas
        const stations = await getPrinterStationsDB(tenantId);
        const activeStations = stations.filter(s => s.is_active);

        if (activeStations.length === 0) {
            throw new Error('No hay estaciones de impresora activas');
        }

        // Generar contenido para recibo (estación de recibos o general)
        const receiptStation = activeStations.find(s => s.station_type === 'receipt') || 
                              activeStations.find(s => s.station_type === 'general');
        
        if (receiptStation) {
            const receiptContent = generateReceiptContent(orderData);
            const insertSql = `
                    INSERT INTO print_jobs (tenant_id, order_id, printer_station_id, printer_name, content, status)
                    VALUES (?, ?, ?, ?, ?, 'pending')
                `;
            const result = await query(insertSql, [
                tenantId, orderId, receiptStation.id, receiptStation.usb_printer_name, receiptContent
            ]);
            jobs.push(result.insertId);
        }

        // Generar contenido para cocina si hay items
        if (items && items.length > 0) {
            const kitchenStation = activeStations.find(s => s.station_type === 'kitchen');
            if (kitchenStation) {
                const kitchenContent = generateKitchenTicketContent(orderData);
               const insertSql = `
                    INSERT INTO print_jobs (tenant_id, order_id, printer_station_id, printer_name, content, status)
                    VALUES (?, ?, ?, ?, ?, 'pending')
                `;
                const result = await query(insertSql, [
                    tenantId, orderId, kitchenStation.id, kitchenStation.usb_printer_name, kitchenContent
                ]);
                jobs.push(result.insertId);
            }
        }

        return jobs;
    } catch (error) {
        console.error('Error al crear trabajos de impresión:', error);
        throw error;
    }
};

// Obtener trabajos de impresión pendientes
const getPendingPrintJobsDB = async (tenantId, stationId = null) => {
    try {
        let sql = `
            SELECT pj.*, ps.station_name, ps.usb_printer_name
            FROM print_jobs pj
            LEFT JOIN printer_stations ps ON pj.printer_station_id = ps.id
            WHERE pj.tenant_id = ? AND pj.status = 'pending'
        `;
        const params = [tenantId];

        if (stationId) {
            sql += ` AND pj.printer_station_id = ?`;
            params.push(stationId);
        }

        sql += ` ORDER BY pj.created_at ASC`;
        
        const jobs = await query(sql, params);
        return jobs;
    } catch (error) {
        console.error('Error al obtener trabajos pendientes:', error);
        throw error;
    }
};

// Marcar trabajo como completado
const markPrintJobCompletedDB = async (tenantId, jobId) => {
    try {
        const sql = `
            UPDATE print_jobs SET status = 'completed', updated_at = NOW()
            WHERE id = ? AND tenant_id = ?
        `;
        const result = await query(sql, [jobId, tenantId]);
        return result.affectedRows > 0;
    } catch (error) {
        console.error('Error al marcar trabajo como completado:', error);
        throw error;
    }
};

// Marcar trabajo como fallido
const markPrintJobFailedDB = async (tenantId, jobId, errorMessage = null) => {
    try {
        const sql = `
            UPDATE print_jobs SET status = 'failed', error_message = ?, updated_at = NOW()
            WHERE id = ? AND tenant_id = ?
        `;
        const result = await query(sql, [errorMessage, jobId, tenantId]);
        return result.affectedRows > 0;
    } catch (error) {
        console.error('Error al marcar trabajo como fallido:', error);
        throw error;
    }
};

// Generar contenido de recibo
const generateReceiptContent = (orderData) => {
    const { orderId, items = [], customerInfo = {}, total, orderType, createdAt } = orderData;
    
    let html = `
        <div style="width: 300px; font-family: monospace; font-size: 16px; line-height: 1.6;">
            <div style="text-align: center; margin-bottom: 20px;">
                <h2 style="margin: 0; font-size: 20px; font-weight: bold;">RESTAURANTE</h2>
                <p style="margin: 5px 0; font-size: 14px;">Ticket de Venta</p>
            </div>
            
            <div style="margin-bottom: 15px;">
                <p style="margin: 0; font-size: 16px;"><strong>Orden #:</strong> ${orderId}</p>
                <p style="margin: 0; font-size: 16px;"><strong>Fecha:</strong> ${new Date(createdAt || Date.now()).toLocaleString('es-ES')}</p>
                <p style="margin: 0; font-size: 16px;"><strong>Tipo:</strong> ${orderType === 'takeaway' ? 'PARA LLEVAR' : 'En Mesa'}</p>
            </div>

            ${orderType === 'takeaway' ? `
            <div style="text-align: center; margin: 15px 0; padding: 10px; border: 2px solid #000; font-weight: bold; font-size: 18px;">
                PARA LLEVAR
            </div>
            ` : ''}
            
            <div style="border-top: 1px dashed #000; padding-top: 10px; margin-bottom: 10px;">
                <p style="margin: 0; font-weight: bold; font-size: 16px;">ITEMS:</p>
            </div>
            
            ${items.map(item => `
                <div style="margin-bottom: 8px;">
                    <p style="margin: 0; font-size: 16px;"><strong>${item.name}</strong></p>
                    <p style="margin: 0; font-size: 14px;">${item.quantity} x $${item.price} = $${(item.quantity * item.price).toFixed(2)}</p>
                </div>
            `).join('')}
            
            <div style="border-top: 1px dashed #000; padding-top: 10px; margin-top: 15px;">
                <p style="margin: 0; text-align: right; font-weight: bold; font-size: 18px;">
                    TOTAL: $${total}
                </p>
            </div>
            
            <div style="text-align: center; margin-top: 20px; font-size: 14px;">
                <p style="margin: 0;">¡Gracias por su compra!</p>
            </div>
        </div>
    `;
    
    return html;
};

// Generar contenido de ticket de cocina
const generateKitchenTicketContent = (orderData) => {
    const { orderId, items = [], orderType, createdAt } = orderData;
    
    let html = `
        <div style="width: 300px; font-family: monospace; font-size: 16px; line-height: 1.6;">
            <div style="text-align: center; margin-bottom: 20px;">
                <h2 style="margin: 0; font-size: 20px; font-weight: bold;">COCINA</h2>
                <p style="margin: 5px 0; font-size: 14px;">Orden de Preparación</p>
            </div>
            
            <div style="margin-bottom: 15px;">
                <p style="margin: 0; font-size: 16px;"><strong>Orden #:</strong> ${orderId}</p>
                <p style="margin: 0; font-size: 16px;"><strong>Hora:</strong> ${new Date(createdAt || Date.now()).toLocaleString('es-ES')}</p>
                <p style="margin: 0; font-size: 16px;"><strong>Tipo:</strong> ${orderType === 'takeaway' ? 'PARA LLEVAR' : 'En Mesa'}</p>
            </div>

            ${orderType === 'takeaway' ? `
            <div style="text-align: center; margin: 15px 0; padding: 10px; border: 2px solid #000; font-weight: bold; font-size: 18px;">
                PARA LLEVAR
            </div>
            ` : ''}
            
            <div style="border-top: 1px dashed #000; padding-top: 10px; margin-bottom: 10px;">
                <p style="margin: 0; font-weight: bold; font-size: 16px;">PREPARAR:</p>
            </div>
            
            ${items.map(item => `
                <div style="margin-bottom: 12px; padding: 8px; border: 1px solid #ccc;">
                    <p style="margin: 0; font-weight: bold; font-size: 18px;">${item.quantity}x ${item.name}</p>
                    ${item.notes ? `<p style="margin: 5px 0 0 0; font-size: 14px; font-style: italic;">Nota: ${item.notes}</p>` : ''}
                </div>
            `).join('')}
            
            <div style="text-align: center; margin-top: 20px; font-size: 14px;">
                <p style="margin: 0;">--- FIN DE ORDEN ---</p>
            </div>
        </div>
    `;
    
    return html;
};

module.exports = {
    getPrinterStationsDB,
    createPrinterStationDB,
    updatePrinterStationDB,
    deletePrinterStationDB,
    getCategoryAssignmentsDB,
    setCategoryAssignmentDB,
    removeCategoryAssignmentDB,
    createPrintJobsForOrderDB,
    getPendingPrintJobsDB,
    markPrintJobCompletedDB,
    markPrintJobFailedDB,
    generateReceiptContent,
    generateKitchenTicketContent
};
