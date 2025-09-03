const { getMySqlPromiseConnection } = require("../config/mysql.db");

exports.getPrinterStationsDB = async (tenantId) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        const [stations] = await conn.query(`
            SELECT * FROM printer_stations 
            WHERE tenant_id = ? 
            ORDER BY station_type, station_name
        `, [tenantId]);

        return stations;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.createPrinterStationDB = async (tenantId, stationData, createdBy) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        await conn.beginTransaction();

        console.log("🚀 Datos recibidos en createPrinterStationDB:", stationData);
        console.log("🖨️ USB Printer Name específico en backend:", stationData.usb_printer_name);
        console.log("🔧 Connection Type en backend:", stationData.connection_type);

        // Extraer los datos con los nombres correctos
        const {
            station_name,
            station_type,
            connection_type = 'network',
            printerName,
            printerIp,
            printerPort,
            usb_printer_name,
            printerType,
            isActive,
            is_default,
            printHeader,
            printFooter,
            headerText,
            footerText,
            paperWidth,
            fontSize
        } = stationData;

        // Si es default, quitar default de otras estaciones del mismo tipo
        if (is_default) {
            await conn.query(`
                UPDATE printer_stations 
                SET is_default = FALSE 
                WHERE tenant_id = ? AND station_type = ?
            `, [tenantId, station_type]);
        }

        const [result] = await conn.query(`
            INSERT INTO printer_stations 
            (tenant_id, station_name, station_type, connection_type, printer_name, printer_ip, printer_port,
             usb_printer_name, printer_type, is_active, is_default, print_header, print_footer, header_text,
             footer_text, paper_width, font_size)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            tenantId, station_name, station_type, connection_type, printerName, printerIp, printerPort,
            usb_printer_name, printerType, isActive, is_default, printHeader, printFooter, headerText,
            footerText, paperWidth, fontSize
        ]);

        await conn.commit();
        return result.insertId;
    } catch (error) {
        await conn.rollback();
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.updatePrinterStationDB = async (tenantId, stationId, stationData) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        await conn.beginTransaction();

        console.log("🔄 Datos recibidos en updatePrinterStationDB:", stationData);
        console.log("🖨️ USB Printer Name para actualización:", stationData.usb_printer_name);
        console.log("🔧 Connection Type para actualización:", stationData.connection_type);
        console.log("🆔 Station ID:", stationId);
        console.log("🏢 Tenant ID:", tenantId);

        // Extraer los datos con los nombres correctos
        const {
            station_name,
            station_type,
            connection_type = 'network',
            printerName,
            printerIp,
            printerPort,
            usb_printer_name,
            printerType,
            isActive,
            is_default,
            printHeader,
            printFooter,
            headerText,
            footerText,
            paperWidth,
            fontSize
        } = stationData;

        // Si es default, quitar default de otras estaciones del mismo tipo
        if (is_default) {
            await conn.query(`
                UPDATE printer_stations 
                SET is_default = FALSE 
                WHERE tenant_id = ? AND station_type = ? AND id != ?
            `, [tenantId, station_type, stationId]);
        }

        await conn.query(`
            UPDATE printer_stations 
            SET station_name = ?, station_type = ?, connection_type = ?, printer_name = ?, printer_ip = ?,
                printer_port = ?, usb_printer_name = ?, printer_type = ?, is_active = ?, is_default = ?,
                print_header = ?, print_footer = ?, header_text = ?, footer_text = ?,
                paper_width = ?, font_size = ?, updated_at = NOW()
            WHERE id = ? AND tenant_id = ?
        `, [
            station_name, station_type, connection_type, printerName, printerIp, printerPort,
            usb_printer_name, printerType, isActive, is_default, printHeader, printFooter,
            headerText, footerText, paperWidth, fontSize, stationId, tenantId
        ]);

        await conn.commit();
        return true;
    } catch (error) {
        await conn.rollback();
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.deletePrinterStationDB = async (tenantId, stationId) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        await conn.beginTransaction();

        // Verificar que no sea la única estación activa de su tipo
        const [station] = await conn.query(`
            SELECT station_type FROM printer_stations 
            WHERE id = ? AND tenant_id = ?
        `, [stationId, tenantId]);

        if (station.length === 0) {
            throw new Error('Estación de impresión no encontrada');
        }

        const stationType = station[0].station_type;

        const [activeStations] = await conn.query(`
            SELECT COUNT(*) as count FROM printer_stations 
            WHERE tenant_id = ? AND station_type = ? AND is_active = TRUE
        `, [tenantId, stationType]);

        if (activeStations[0].count <= 1) {
            throw new Error('No se puede eliminar la única estación activa de este tipo');
        }

        // Eliminar estación
        await conn.query(`
            DELETE FROM printer_stations 
            WHERE id = ? AND tenant_id = ?
        `, [stationId, tenantId]);

        await conn.commit();
        return true;
    } catch (error) {
        await conn.rollback();
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.getCategoryAssignmentsDB = async (tenantId) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        const [assignments] = await conn.query(`
            SELECT * FROM printer_assignments_detailed 
            WHERE tenant_id = ? 
            ORDER BY category_title, station_name
        `, [tenantId]);

        return assignments;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.setCategoryAssignmentDB = async (tenantId, categoryId, stationId, assignmentData) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        console.log("🔗 Servicio setCategoryAssignmentDB - parámetros:", {
            tenantId, categoryId, stationId, assignmentData
        });
        
        const {
            printOnOrder = true,
            printOnComplete = false,
            priority = 1
        } = assignmentData || {};

        console.log("🔗 Ejecutando query con valores:", {
            tenantId, categoryId, stationId, printOnOrder, printOnComplete, priority
        });

        // Verificar si la tabla existe y crearla si es necesario   
        try {
        await conn.query(`
                CREATE TABLE IF NOT EXISTS category_printer_assignments (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    tenant_id INT NOT NULL,
                    category_id INT NOT NULL,
                    printer_station_id INT NOT NULL,
                    print_on_order BOOLEAN DEFAULT TRUE,
                    print_on_complete BOOLEAN DEFAULT FALSE,
                    priority INT DEFAULT 1,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    UNIQUE KEY unique_assignment (tenant_id, category_id),
                    FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
                    FOREIGN KEY (printer_station_id) REFERENCES printer_stations(id) ON DELETE CASCADE
                )
            `);
            console.log("✅ Tabla category_printer_assignments verificada/creada");
        } catch (tableError) {
            console.warn("⚠️ Error verificando tabla, continuando...", tableError.message);
        }

        const result = await conn.query(`
            INSERT INTO category_printer_assignments 
            (tenant_id, category_id, printer_station_id, print_on_order, print_on_complete, priority)
            VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                printer_station_id = VALUES(printer_station_id),
                print_on_order = VALUES(print_on_order),
                print_on_complete = VALUES(print_on_complete),
                priority = VALUES(priority),
                updated_at = NOW()
        `, [tenantId, categoryId, stationId, printOnOrder, printOnComplete, priority]);

        console.log("✅ Query ejecutada exitosamente:", result);
        return true;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.removeCategoryAssignmentDB = async (tenantId, categoryId) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        await conn.query(`
            DELETE FROM category_printer_assignments 
            WHERE tenant_id = ? AND category_id = ?
        `, [tenantId, categoryId]);

        return true;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.createPrintJobsForOrderDB = async (tenantId, orderId) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        await conn.beginTransaction();

        // Obtener items del pedido agrupados por categoría Y delivery_type
        const [orderItems] = await conn.query(`
            SELECT 
                oi.id as order_item_id,
                oi.quantity,
                oi.notes,
                mi.title as item_title,
                mi.category_id,
                c.title as category_title,
                miv.title as variant_title,
                o.delivery_type,
                -- Buscar asignación de impresora para esta categoría
                COALESCE(cpa.printer_station_id, ps_default.id) as station_id,
                COALESCE(cpa.print_on_order, TRUE) as should_print,
                COALESCE(cpa.priority, 1) as priority
            FROM order_items oi
            JOIN menu_items mi ON oi.item_id = mi.id
            JOIN categories c ON mi.category_id = c.id
            JOIN orders o ON oi.order_id = o.id
            LEFT JOIN category_printer_assignments cpa ON c.id = cpa.category_id AND cpa.tenant_id = ?
            LEFT JOIN printer_stations ps_default ON ps_default.tenant_id = ? AND ps_default.station_type = 'kitchen' AND ps_default.is_default = TRUE
            WHERE oi.order_id = ? AND oi.tenant_id = ?
            ORDER BY priority, category_title, item_title
        `, [tenantId, tenantId, orderId, tenantId]);

        // Agrupar por estación de impresión
        const stationGroups = {};
        
        for (const item of orderItems) {
            if (!item.should_print || !item.station_id) continue;
            
            if (!stationGroups[item.station_id]) {
                stationGroups[item.station_id] = {
                    stationId: item.station_id,
                    items: []
                };
            }
            
            stationGroups[item.station_id].items.push(item);
        }

        // Crear trabajos de impresión para cada estación
        for (const stationId in stationGroups) {
            const group = stationGroups[stationId];
            
            // Obtener delivery_type del primer item (todos tienen el mismo)
            const deliveryType = group.items[0]?.delivery_type;
            
            // Generar contenido del ticket
            const content = generateKitchenTicketContent(group.items, orderId, deliveryType);
            
            await conn.query(`
                INSERT INTO print_jobs 
                (tenant_id, order_id, printer_station_id, job_type, content, status)
                VALUES (?, ?, ?, 'kitchen', ?, 'pending')
            `, [tenantId, orderId, stationId, content]);
        }

        await conn.commit();
        return Object.keys(stationGroups).length;
    } catch (error) {
        await conn.rollback();
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.getPendingPrintJobsDB = async (tenantId, stationId = null) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        let query = `
            SELECT 
                pj.*,
                ps.station_name,
                ps.station_type,
                ps.printer_name,
                ps.printer_ip,
                ps.printer_port,
                ps.usb_printer_name,
                o.token_no,
                o.date as order_date
            FROM print_jobs pj
            JOIN printer_stations ps ON pj.printer_station_id = ps.id
            JOIN orders o ON pj.order_id = o.id
            WHERE pj.tenant_id = ? AND pj.status = 'pending'
        `;
        
        const params = [tenantId];
        
        if (stationId) {
            query += ` AND pj.printer_station_id = ?`;
            params.push(stationId);
        }
        
        query += ` ORDER BY pj.created_at ASC`;
        
        const [jobs] = await conn.query(query, params);
        return jobs;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.markPrintJobCompletedDB = async (tenantId, jobId) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        await conn.query(`
            UPDATE print_jobs 
            SET status = 'completed', completed_at = NOW(), print_count = print_count + 1
            WHERE id = ? AND tenant_id = ?
        `, [jobId, tenantId]);

        return true;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.markPrintJobFailedDB = async (tenantId, jobId, errorMessage) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        await conn.query(`
            UPDATE print_jobs 
            SET status = 'failed', error_message = ?, last_print_attempt = NOW()
            WHERE id = ? AND tenant_id = ?
        `, [errorMessage, jobId, tenantId]);

        return true;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

// Helper function para generar contenido del ticket de cocina
function generateKitchenTicketContent(items, orderId, deliveryType = null) {
    // Determinar si es para llevar
    const isTakeaway = deliveryType && (
        deliveryType.toLowerCase().includes('takeaway') || 
        deliveryType.toLowerCase().includes('pickup') ||
        deliveryType.toLowerCase().includes('llevar')
    );
    
    // Generar HTML con estilos más grandes para tickets de cocina
    let content = `
<div style="font-family: 'Courier New', monospace; font-size: 14pt; line-height: 1.4; text-align: center;">
    <h2 style="font-size: 18pt; font-weight: bold; margin: 10px 0;">ORDEN #${orderId}</h2>
    <p style="font-size: 12pt; margin: 5px 0;">${new Date().toLocaleString()}</p>`;
    
    // AGREGAR ETIQUETA PARA LLEVAR EN GRANDE
    if (isTakeaway) {
        content += `
    <div style="background: #000; color: #fff; padding: 15px; margin: 15px 0; border: 3px solid #000;">
        <h1 style="font-size: 28pt; font-weight: bold; margin: 0; text-align: center;">
            🥡 PARA LLEVAR 🥡
        </h1>
    </div>`;
    }
    
    content += `
    <div style="border-top: 2px solid #000; margin: 10px 0;"></div>

`;

    let currentCategory = '';
    
    for (const item of items) {
        if (item.category_title !== currentCategory) {
            currentCategory = item.category_title;
            content += `
    <div style="margin: 15px 0;">
        <h3 style="font-size: 16pt; font-weight: bold; text-align: center; background: #000; color: #fff; padding: 5px; margin: 10px 0;">
            ${currentCategory.toUpperCase()}
        </h3>
    </div>`;
        }
        
        content += `
    <div style="margin: 8px 0; font-size: 14pt; text-align: left;">
        <strong>${item.quantity}x ${item.item_title}</strong>`;
        
        if (item.variant_title) {
            content += `<br><span style="font-size: 12pt; color: #666;">(${item.variant_title})</span>`;
        }
        
        if (item.notes) {
            content += `<br><span style="font-size: 12pt; font-style: italic; color: #333;">Nota: ${item.notes}</span>`;
        }
        
        content += `
    </div>`;
    }
    
    content += `
    <div style="border-top: 2px solid #000; margin: 15px 0;"></div>
    <div style="text-align: center;">
        <h2 style="font-size: 18pt; font-weight: bold; margin: 10px 0;">ORDEN #${orderId}</h2>
        <p style="font-size: 14pt; margin: 5px 0;">${new Date().toLocaleTimeString()}</p>
    </div>
</div>
`;
    
    return content;
}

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
    generateKitchenTicketContent
};
