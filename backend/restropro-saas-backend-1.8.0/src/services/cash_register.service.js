const { getMySqlPromiseConnection } = require("../config/mysql.db");

// 🔍 VERIFICAR SI HAY CAJA ABIERTA
exports.isCashRegisterOpenDB = async (tenantId) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        const [registers] = await conn.query(`
            SELECT id FROM cash_registers 
            WHERE tenant_id = ? AND status = 'open'
            LIMIT 1
        `, [tenantId]);

        return registers.length > 0;

    } catch (error) {
        console.error("Error checking cash register status:", error);
        throw error;
    } finally {
        conn.release();
    }
};

// 💰 ABRIR CAJA
exports.openCashRegisterDB = async (tenantId, openedBy, openingBalance, openingNotes) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        // 1. Verificar si ya hay una caja abierta
        const [openRegisters] = await conn.query(`
            SELECT id FROM cash_registers 
            WHERE tenant_id = ? AND status = 'open'
            LIMIT 1
        `, [tenantId]);

        if (openRegisters.length > 0) {
            throw new Error("Ya existe una caja abierta. Debe cerrarla antes de abrir una nueva.");
        }

        // 2. Abrir nueva caja
        const [result] = await conn.query(`
            INSERT INTO cash_registers (
                tenant_id, opened_by, opened_at, opening_balance, opening_notes
            ) VALUES (?, ?, NOW(), ?, ?)
        `, [tenantId, openedBy, openingBalance, openingNotes]);

        return result.insertId;

    } catch (error) {
        console.error("Error opening cash register:", error);
        throw error;
    } finally {
        conn.release();
    }
};

// 💰 OBTENER CAJA ACTUAL
exports.getCurrentCashSessionDB = async (tenantId) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        console.log('🔍 getCurrentCashSessionDB - Buscando caja para tenant:', tenantId);
        
        // 1. Obtener caja actual
        const [registers] = await conn.query(`
            SELECT 
                cr.*,
                COUNT(i.id) as total_orders,
                SUM(CASE WHEN i.payment_type_id = 1 OR i.payment_type_id IS NULL THEN i.total ELSE 0 END) as cash_sales,
                SUM(CASE WHEN i.payment_type_id = 2 THEN i.total ELSE 0 END) as card_sales,
                SUM(i.total) as total_sales
            FROM cash_registers cr
            LEFT JOIN invoices i ON i.cash_register_id = cr.id
            WHERE cr.tenant_id = ? AND cr.status = 'open'
            GROUP BY cr.id
            LIMIT 1
        `, [tenantId]);
        
        console.log('💰 getCurrentCashSessionDB - Cajas encontradas:', registers);

        // Si no hay caja abierta, devolver estructura vacía
        if (registers.length === 0) {
            return {
                session: {
                    id: null,
                    status: 'closed',
                    created_by: null,
                    opened_at: null,
                    opening_balance: 0,
                    total_transactions: 0,
                    cash_sales: 0,
                    card_sales: 0,
                    total_sales: 0,
                    cashPayments: 0,
                    cardPayments: 0,
                    totalOrders: 0,
                    totalSales: 0
                }
            };
        }

        const register = registers[0];

        return {
            session: {
                id: register.id,
                status: register.status,
                created_by: register.opened_by,
                opened_at: register.opened_at,
                opening_balance: register.opening_balance,
                total_transactions: register.total_orders || 0,
                cash_sales: register.cash_sales || 0,
                card_sales: register.card_sales || 0,
                total_sales: register.total_sales || 0,
                cashPayments: register.cash_sales || 0,
                cardPayments: register.card_sales || 0,
                totalOrders: register.total_orders || 0,
                totalSales: register.total_sales || 0
            }
        };

    } catch (error) {
        console.error("Error getting current register:", error);
        throw error;
    } finally {
        conn.release();
    }
};

// 💰 CERRAR CAJA
exports.closeCashRegisterDB = async (tenantId, closedBy, closingBalance, closingNotes) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        // 1. Obtener caja abierta
        const [registers] = await conn.query(`
            SELECT id FROM cash_registers 
            WHERE tenant_id = ? AND status = 'open'
            LIMIT 1
        `, [tenantId]);

        if (registers.length === 0) {
            throw new Error("No hay una caja abierta para cerrar");
        }

        const registerId = registers[0].id;

        // 2. Obtener totales finales
        const [totals] = await conn.query(`
            SELECT 
                COUNT(*) as total_orders,
                SUM(CASE WHEN payment_type_id = 1 OR payment_type_id IS NULL THEN total ELSE 0 END) as cash_sales,
                SUM(CASE WHEN payment_type_id = 2 THEN total ELSE 0 END) as card_sales,
                SUM(total) as total_sales
            FROM invoices 
            WHERE cash_register_id = ?
        `, [registerId]);

        // 3. Cerrar caja
        await conn.query(`
            UPDATE cash_registers 
            SET 
                status = 'closed',
                closed_by = ?,
                closed_at = NOW(),
                closing_balance = ?,
                closing_notes = ?,
                cash_sales = ?,
                card_sales = ?,
                total_orders = ?,
                total_sales = ?
            WHERE id = ?
        `, [
            closedBy,
            closingBalance,
            closingNotes,
            totals[0].cash_sales || 0,
            totals[0].card_sales || 0,
            totals[0].total_orders || 0,
            totals[0].total_sales || 0,
            registerId
        ]);
        
        return {
            totalSales: totals[0].total_sales || 0,
            totalCash: totals[0].cash_sales || 0,
            totalCard: totals[0].card_sales || 0,
            totalOrders: totals[0].total_orders || 0,
            closingBalance,
            closingNotes
        };

    } catch (error) {
        console.error("Error closing register:", error);
        throw error;
    } finally {
        conn.release();
    }
};

// 📋 HISTORIAL DE CAJAS
exports.getSessionsHistoryDB = async (tenantId, limit = 20, offset = 0) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        const [registers] = await conn.query(`
            SELECT 
                cr.*,
                COUNT(i.id) as total_orders,
                SUM(CASE WHEN i.payment_type_id = 1 OR i.payment_type_id IS NULL THEN i.total ELSE 0 END) as cash_sales,
                SUM(CASE WHEN i.payment_type_id = 2 THEN i.total ELSE 0 END) as card_sales,
                SUM(i.total) as total_sales
            FROM cash_registers cr
            LEFT JOIN invoices i ON i.cash_register_id = cr.id
            WHERE cr.tenant_id = ?
            GROUP BY cr.id
            ORDER BY cr.opened_at DESC
            LIMIT ? OFFSET ?
        `, [tenantId, limit, offset]);

        return registers.map(register => ({
            id: register.id,
            status: register.status,
            created_by: register.opened_by,
            opened_at: register.opened_at,
            closed_at: register.closed_at,
            opening_balance: register.opening_balance,
            closing_balance: register.closing_balance,
            total_transactions: register.total_orders,
            cash_sales: register.cash_sales || 0,
            card_sales: register.card_sales || 0,
            total_sales: register.total_sales || 0
        }));

    } catch (error) {
        console.error("Error getting registers history:", error);
        throw error;
    } finally {
        conn.release();
    }
};

// 🌅 CIERRE DE DÍA
exports.closeDayAllSessionsDB = async (tenantId, closedBy, closingNotes) => {
    const conn = await getMySqlPromiseConnection();
    
    try {
        // 1. Obtener cajas abiertas
        const [openRegisters] = await conn.query(`
            SELECT id FROM cash_registers 
             WHERE tenant_id = ? AND status = 'open' 
        `, [tenantId]);

        if (openRegisters.length === 0) {
            throw new Error("No hay cajas abiertas para cerrar");
        }

        // 2. Obtener totales del día
        const [totals] = await conn.query(`
            SELECT 
                COUNT(*) as total_orders,
                SUM(CASE WHEN payment_type_id = 1 OR payment_type_id IS NULL THEN total ELSE 0 END) as cash_sales,
                SUM(CASE WHEN payment_type_id = 2 THEN total ELSE 0 END) as card_sales,
                SUM(total) as total_sales
            FROM invoices 
            WHERE tenant_id = ? 
            AND DATE(created_at) = CURDATE()
        `, [tenantId]);

        // 3. Cerrar todas las cajas abiertas
        await conn.query(`
            UPDATE cash_registers 
            SET 
                status = 'closed',
                closed_by = ?,
                closed_at = NOW(),
                closing_balance = opening_balance + IFNULL(
                    (SELECT SUM(total) 
                     FROM invoices 
                     WHERE cash_register_id = cash_registers.id),
                    0
                ),
                closing_notes = ?,
                cash_sales = IFNULL(
                    (SELECT SUM(total) 
                     FROM invoices 
                     WHERE cash_register_id = cash_registers.id 
                     AND (payment_type_id = 1 OR payment_type_id IS NULL)),
                    0
                ),
                card_sales = IFNULL(
                    (SELECT SUM(total) 
                     FROM invoices 
                     WHERE cash_register_id = cash_registers.id 
                     AND payment_type_id = 2),
                    0
                ),
                total_orders = IFNULL(
                    (SELECT COUNT(*) 
                     FROM invoices 
                     WHERE cash_register_id = cash_registers.id),
                    0
                ),
                total_sales = IFNULL(
                    (SELECT SUM(total) 
                     FROM invoices 
                     WHERE cash_register_id = cash_registers.id),
                    0
                )
            WHERE tenant_id = ? AND status = 'open'
        `, [closedBy, closingNotes, tenantId]);
        
        return {
            closedSessions: openRegisters.length,
            totalSales: totals[0].total_sales || 0,
            totalCash: totals[0].cash_sales || 0,
            totalCard: totals[0].card_sales || 0,
            totalOrders: totals[0].total_orders || 0,
            message: `Se cerraron ${openRegisters.length} cajas`
        };

    } catch (error) {
        console.error("Error closing day:", error);
        throw error;
    } finally {
        conn.release();
    }
};