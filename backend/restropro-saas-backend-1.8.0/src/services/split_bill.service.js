const { getMySqlPromiseConnection } = require("../config/mysql.db");

/**
 * @desc: Get all order items that are available for splitting.
 * It fetches items from an order and subtracts any quantities
 * that have already been moved to another split bill.
 */
exports.getOrderItemsForSplitDB = async (orderIds, tenantId) => {
    const conn = await getMySqlPromiseConnection();
    try {
    const sql = `
            SELECT 
        oi.id AS order_item_id,
                oi.order_id,
                oi.item_id,
        mi.title AS item_title,
                oi.variant_id,
        miv.title AS variant_title,
                oi.price,
        oi.quantity AS total_quantity,
        COALESCE(SUM(sbi.quantity), 0) AS quantity_in_splits,
        (oi.quantity - COALESCE(SUM(sbi.quantity), 0)) AS available_quantity,
        0 AS tax_rate,
        'percentage' AS tax_type,
                oi.addons,
        oi.notes
            FROM order_items oi
            LEFT JOIN menu_items mi ON oi.item_id = mi.id
      LEFT JOIN menu_item_variants miv ON oi.variant_id = miv.id
      LEFT JOIN split_bill_items sbi ON oi.id = sbi.original_order_item_id
      WHERE oi.order_id IN (?) AND oi.tenant_id = ?
      GROUP BY oi.id, mi.title, miv.title
      HAVING available_quantity > 0;
    `;

    const [orderItems] = await conn.query(sql, [orderIds, tenantId]);
    return orderItems;
    } catch (error) {
    console.error("Error in getOrderItemsForSplitDB:", error);
        throw error;
    } finally {
    if (conn) conn.release();
  }
};

exports.createSplitBillDB = async (splitData, tenantId) => {
  // Logic to create a split bill will be implemented here
  return { success: true, message: "Split bill created (Not Implemented)" };
};

exports.paySplitBillDB = async (splitBillId, paymentData, tenantId) => {
  // Logic to pay a split bill will be implemented here
  return { success: true, message: "Split bill paid (Not Implemented)" };
};

exports.deleteSplitBillDB = async (splitBillId, tenantId) => {
  // Logic to delete a split bill will be implemented here
  return { success: true, message: "Split bill deleted (Not Implemented)" };
};

exports.getSplitBillsByOrderDB = async (tenantId, orderIds) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        const orderIdsStr = orderIds.join(',');
        
        const [splitBills] = await conn.query(`
            SELECT * FROM split_bills_detailed 
            WHERE tenant_id = ? AND original_order_id IN (${orderIdsStr})
            ORDER BY split_number, created_at
        `, [tenantId]);

        // Obtener items para cada split
        for (const split of splitBills) {
            const [items] = await conn.query(`
                SELECT 
                    sbi.*,
                    mi.title as item_title,
                    miv.title as variant_title
                FROM split_bill_items sbi
                LEFT JOIN menu_items mi ON sbi.item_id = mi.id
                LEFT JOIN menu_item_variants miv ON sbi.variant_id = miv.id
                WHERE sbi.split_bill_id = ? AND sbi.tenant_id = ?
                ORDER BY sbi.id
            `, [split.id, tenantId]);

            // Parse addons para cada item con validación robusta
            split.items = items.map(item => {
                let parsedAddons = [];
                if (item.addons) {
                    try {
                        // Verificar si addons es string antes de hacer trim
                        if (typeof item.addons === 'string') {
                            const trimmedAddons = item.addons.trim();
                            if (trimmedAddons && trimmedAddons !== '[]' && trimmedAddons !== '{}') {
                                parsedAddons = JSON.parse(trimmedAddons);
                            }
                        } else if (Array.isArray(item.addons)) {
                            // Si ya es un array, usarlo directamente
                            parsedAddons = item.addons;
                        } else if (typeof item.addons === 'object') {
                            // Si es un objeto, convertirlo a array
                            parsedAddons = [item.addons];
                        }
                    } catch (parseError) {
                        console.warn(`Error parsing addons for item ${item.id}:`, parseError.message);
                        parsedAddons = [];
                    }
                }
                return {
                ...item,
                    addons: parsedAddons
                };
            });
        }

        return splitBills;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.getSplitBillReportDB = async (tenantId, splitBillId) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        const [splitBill] = await conn.query(`
            SELECT * FROM split_bills_detailed 
            WHERE id = ? AND tenant_id = ?
            LIMIT 1
        `, [splitBillId, tenantId]);

        if (splitBill.length === 0) {
            return null;
        }

        const split = splitBill[0];

        // Obtener items del split
        const [items] = await conn.query(`
            SELECT 
                sbi.*,
                mi.title as item_title,
                miv.title as variant_title
            FROM split_bill_items sbi
            LEFT JOIN menu_items mi ON sbi.item_id = mi.id
            LEFT JOIN menu_item_variants miv ON sbi.variant_id = miv.id
            WHERE sbi.split_bill_id = ? AND sbi.tenant_id = ?
            ORDER BY sbi.id
        `, [splitBillId, tenantId]);

        split.items = items.map(item => ({
            ...item,
            addons: item.addons ? JSON.parse(item.addons) : []
        }));

        return split;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

// Crear una nueva cuenta separada
exports.createSplitBillDB = async (splitName, items, orderIds, tenantId, userId) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        await conn.beginTransaction();
        
        // Crear el split bill principal
        const [result] = await conn.query(`
            INSERT INTO split_bills (split_name, order_ids, total_amount, status, created_by, tenant_id)
            VALUES (?, ?, ?, 'pending', ?, ?)
        `, [splitName, JSON.stringify(orderIds), 0, userId, tenantId]);
        
        const splitBillId = result.insertId;
        let totalAmount = 0;
        
        // Insertar los items del split bill
        for (const item of items) {
            const itemTotal = item.quantity * item.price;
            totalAmount += itemTotal;
            
            await conn.query(`
                INSERT INTO split_bill_items (
                    split_bill_id, original_order_item_id, item_id, variant_id, 
                    quantity, price, total, tenant_id
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                splitBillId, item.orderItemId, item.item_id, item.variant_id,
                item.quantity, item.price, itemTotal, tenantId
            ]);
        }
        
        // Actualizar el total del split bill
        await conn.query(`
            UPDATE split_bills SET total_amount = ? WHERE id = ?
        `, [totalAmount, splitBillId]);
        
        await conn.commit();
        return splitBillId;
        
    } catch (error) {
        await conn.rollback();
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

// Procesar pago de una cuenta separada
exports.paySplitBillDB = async (splitBillId, paymentType, amountReceived, tenantId, userId) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        await conn.beginTransaction();
        
        // Obtener información del split bill
        const [splitBills] = await conn.query(`
            SELECT * FROM split_bills WHERE id = ? AND tenant_id = ?
        `, [splitBillId, tenantId]);
        
        if (splitBills.length === 0) {
            throw new Error('Cuenta separada no encontrada');
        }
        
        const splitBill = splitBills[0];
        const change = amountReceived ? Math.max(0, amountReceived - splitBill.total_amount) : 0;
        
        // Actualizar el split bill como pagado
        await conn.query(`
            UPDATE split_bills 
            SET status = 'paid', payment_type = ?, amount_received = ?, change_amount = ?, paid_by = ?, paid_at = NOW()
            WHERE id = ?
        `, [paymentType, amountReceived || splitBill.total_amount, change, userId, splitBillId]);
        
        await conn.commit();
        
        // Obtener los datos completos del split bill con items
        const [fullSplitBill] = await conn.query(`
            SELECT sb.*, 
                   GROUP_CONCAT(DISTINCT CONCAT(sbi.quantity, 'x ', COALESCE(mi.title, 'Item'), 
                   CASE WHEN miv.title IS NOT NULL THEN CONCAT(' (', miv.title, ')') ELSE '' END) 
                   SEPARATOR ', ') as items_description
            FROM split_bills sb
            LEFT JOIN split_bill_items sbi ON sb.id = sbi.split_bill_id
            LEFT JOIN menu_items mi ON sbi.item_id = mi.id
            LEFT JOIN menu_item_variants miv ON sbi.variant_id = miv.id
            WHERE sb.id = ? AND sb.tenant_id = ?
            GROUP BY sb.id
        `, [splitBillId, tenantId]);

        // Obtener los items detallados
        const [items] = await conn.query(`
            SELECT sbi.*, mi.title as item_title, miv.title as variant_title
            FROM split_bill_items sbi
            LEFT JOIN menu_items mi ON sbi.item_id = mi.id
            LEFT JOIN menu_item_variants miv ON sbi.variant_id = miv.id
            WHERE sbi.split_bill_id = ? AND sbi.tenant_id = ?
        `, [splitBillId, tenantId]);

        return {
            splitBillId,
            totalAmount: splitBill.total_amount,
            amountReceived: amountReceived || splitBill.total_amount,
            change,
            splitBillData: {
                ...fullSplitBill[0],
                items: items
            },
            invoiceId: `SPLIT-${splitBillId}`
        };
        
    } catch (error) {
        await conn.rollback();
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

// Eliminar una cuenta separada pendiente
exports.deleteSplitBillDB = async (splitBillId, tenantId) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        await conn.beginTransaction();
        
        // Verificar que el split bill existe y está pendiente
        const [splitBills] = await conn.query(`
            SELECT status FROM split_bills WHERE id = ? AND tenant_id = ?
        `, [splitBillId, tenantId]);
        
        if (splitBills.length === 0) {
            throw new Error('Cuenta separada no encontrada');
        }
        
        if (splitBills[0].status !== 'pending') {
            throw new Error('Solo se pueden eliminar cuentas separadas pendientes');
        }
        
        // Eliminar items del split bill
        await conn.query(`
            DELETE FROM split_bill_items WHERE split_bill_id = ? AND tenant_id = ?
        `, [splitBillId, tenantId]);
        
        // Eliminar el split bill
        await conn.query(`
            DELETE FROM split_bills WHERE id = ? AND tenant_id = ?
        `, [splitBillId, tenantId]);
        
        await conn.commit();
        
    } catch (error) {
        await conn.rollback();
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};
