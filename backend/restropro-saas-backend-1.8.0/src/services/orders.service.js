const { CONFIG } = require("../config");
const { getMySqlPromiseConnection } = require("../config/mysql.db")

exports.getOrdersDB = async (tenantId) => {
  const conn = await getMySqlPromiseConnection();
  try {

    const sql = `
    SELECT
      o.id,
      o.date,
      o.delivery_type,
      o.customer_type,
      o.customer_id,
      c. \`name\` AS customer_name,
      o.table_id,
      st.table_title,
      st. \`floor\`,
      o.status,
      o.payment_status,
      o.token_no
    FROM
      orders o
      LEFT JOIN customers c ON o.customer_id = c.phone AND c.tenant_id = o.tenant_id
      LEFT JOIN store_tables st ON o.table_id = st.id
    WHERE
      date >= DATE_SUB(NOW(), INTERVAL 1 DAY)
      AND date <= DATE_ADD(NOW(), INTERVAL 1 DAY)
      AND o.status NOT IN ('completed', 'cancelled')
      AND o.tenant_id = ?
    `;

    const [kitchenOrders] = await conn.query(sql, [tenantId]);

    let kitchenOrdersItems = [];
    let addons = [];

    if(kitchenOrders.length > 0) {
      const orderIds = kitchenOrders.map(o=>o.id).join(",");
      const sql2 = `
      SELECT
        oi.id,
        oi.order_id,
        oi.item_id,
        mi.title AS item_title,
        oi.variant_id,
        miv.title as variant_title,
        oi.price,
        oi.quantity,
        oi.status,
        oi.date,
        oi.addons,
        oi.notes
      FROM
        order_items oi
        LEFT JOIN menu_items mi ON oi.item_id = mi.id
        LEFT join menu_item_variants miv ON oi.item_id = miv.item_id AND oi.variant_id = miv.id

      WHERE oi.order_id IN (${orderIds})
      `
      const [kitchenOrdersItemsResult] = await conn.query(sql2);
      kitchenOrdersItems = kitchenOrdersItemsResult;

      const addonIds = [...new Set([...kitchenOrdersItems.flatMap((o)=>o.addons?JSON.parse(o?.addons):[])])].join(",");
      const [addonsResult] = addonIds ? await conn.query(`SELECT id, item_id, title FROM menu_item_addons WHERE id IN (${addonIds});`) : [];
      addons = addonsResult;
    }
    return {
      kitchenOrders,
      kitchenOrdersItems,
      addons
    }

  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    conn.release();
}
};

exports.updateOrderItemStatusDB = async (orderItemId, status, tenantId) => {
  const conn = await getMySqlPromiseConnection();
  try {
    await conn.beginTransaction();

    console.log(`🚨 ACTUALIZANDO ITEM ${orderItemId} CON STATUS "${status}"`);

    const sql = `
    UPDATE order_items SET
    status = ?
    WHERE id = ? AND tenant_id = ?;
    `;

    await conn.query(sql, [status, orderItemId, tenantId]);

    // Obtener el order_id de este item
    const [orderItemResult] = await conn.query(
      'SELECT order_id FROM order_items WHERE id = ? AND tenant_id = ?',
      [orderItemId, tenantId]
    );

    if (orderItemResult.length > 0) {
      const orderId = orderItemResult[0].order_id;

      // Obtener TODOS los items de esta orden
      const [allItems] = await conn.query(
        'SELECT id, status FROM order_items WHERE order_id = ? AND tenant_id = ?',
        [orderId, tenantId]
      );
      
      console.log(`📋 ORDEN ${orderId} - TODOS LOS ITEMS:`, allItems);

      // Obtener el estado actual de la orden
      const [currentOrder] = await conn.query(
        'SELECT id, status FROM orders WHERE id = ? AND tenant_id = ?',
        [orderId, tenantId]
      );
      
      console.log(`📋 ORDEN ${orderId} - ESTADO ACTUAL:`, currentOrder[0]);

      // Verificar items que NO están completados
      const [incompleteItems] = await conn.query(
        'SELECT COUNT(*) as incomplete_count FROM order_items WHERE order_id = ? AND tenant_id = ? AND status NOT IN ("completed", "delivered", "cancelled")',
        [orderId, tenantId]
      );

      console.log(`⏳ Items NO completados en orden ${orderId}: ${incompleteItems[0].incomplete_count}`);

      // Si no hay items incompletos, marcar la orden como completada
      if (incompleteItems[0].incomplete_count === 0) {
        const updateResult = await conn.query(
          'UPDATE orders SET status = "completed" WHERE id = ? AND tenant_id = ?',
          [orderId, tenantId]
        );
        console.log(`✅ ORDEN ${orderId} MARCADA COMO COMPLETED! Filas afectadas:`, updateResult[0].affectedRows);
        
        // Verificar que se actualizó
        const [verifyOrder] = await conn.query(
          'SELECT id, status FROM orders WHERE id = ? AND tenant_id = ?',
          [orderId, tenantId]
        );
        console.log(`🔍 VERIFICACIÓN - Orden ${orderId} nuevo estado:`, verifyOrder[0]);
      } else {
        console.log(`⏳ Orden ${orderId} aún tiene ${incompleteItems[0].incomplete_count} items pendientes`);
      }
    }

    await conn.commit();
    console.log(`✅ TRANSACCIÓN COMPLETADA`);
    return;
  } catch (error) {
    await conn.rollback();
    console.error(`❌ ERROR EN updateOrderItemStatusDB:`, error);
    throw error;
  } finally {
    conn.release();
}
};

exports.cancelOrderDB = async (orderIds, tenantId) => {
  const conn = await getMySqlPromiseConnection();
  try {
    const orderIdsText = orderIds.join(",");

    await conn.query(
      `UPDATE orders SET status = 'cancelled' WHERE id IN (${orderIdsText}) AND tenant_id = ?;`,
      [tenantId]
    );

    return;
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    conn.release();
  }
};


exports.completeOrderDB = async (orderIds, tenantId) => {
  const conn = await getMySqlPromiseConnection();
  try {

    const orderIdsText = orderIds.join(",");

    const sql = `
    UPDATE orders SET
    status = 'completed'
    WHERE id IN (${orderIdsText}) AND tenant_id = ?;
    `;

    await conn.query(sql, [tenantId]);

    return;
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    conn.release();
  }
};

// FUNCIÓN DIRECTA - Actualizar órdenes que tienen items completados
exports.forceUpdateCompletedOrdersDB = async (tenantId) => {
  const conn = await getMySqlPromiseConnection();
  try {
    console.log(`🔥 FORZANDO ACTUALIZACIÓN DE ÓRDENES CON ITEMS COMPLETADOS...`);
    
    // Buscar órdenes que tienen items completados pero la orden sigue en 'created'
    const [ordersToCheck] = await conn.query(`
      SELECT DISTINCT o.id, o.status
      FROM orders o
      INNER JOIN order_items oi ON o.id = oi.order_id AND o.tenant_id = oi.tenant_id
      WHERE o.tenant_id = ? 
      AND o.status = 'created'
      AND oi.status IN ('completed', 'delivered')
    `, [tenantId]);

    console.log(`📋 Órdenes con items completados encontradas:`, ordersToCheck);

    for (const order of ordersToCheck) {
      // Verificar si todos los items de esta orden están completados
      const [incompleteItems] = await conn.query(`
        SELECT COUNT(*) as incomplete_count 
        FROM order_items 
        WHERE order_id = ? AND tenant_id = ? 
        AND status NOT IN ('completed', 'delivered', 'cancelled')
      `, [order.id, tenantId]);

      console.log(`🔍 Orden ${order.id} - Items incompletos: ${incompleteItems[0].incomplete_count}`);

      if (incompleteItems[0].incomplete_count === 0) {
        await conn.query(`
          UPDATE orders SET status = 'completed' 
          WHERE id = ? AND tenant_id = ?
        `, [order.id, tenantId]);
        
        console.log(`✅ ORDEN ${order.id} MARCADA COMO COMPLETED!`);
      }
    }

    return ordersToCheck.length;
  } catch (error) {
    console.error(`❌ ERROR en forceUpdateCompletedOrdersDB:`, error);
    throw error;
  } finally {
    conn.release();
  }
};

// FUNCIÓN ULTRA AGRESIVA - Marcar como completadas todas las órdenes con items listos
exports.ultraForceUpdateCompletedOrdersDB = async (tenantId) => {
  const conn = await getMySqlPromiseConnection();
  try {
    console.log(`🔥 ULTRA FORZANDO ACTUALIZACIÓN DE ÓRDENES COMPLETADAS...`);
    
    // Buscar TODAS las órdenes que tengan al menos un item listo
    const [allOrders] = await conn.query(`
      SELECT DISTINCT o.id, o.status, 
             COUNT(oi.id) as total_items,
             COUNT(CASE WHEN oi.status IN ('completed', 'cancelled', 'delivered', 'preparing', 'ready', 'served') THEN 1 END) as ready_items
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id AND oi.tenant_id = o.tenant_id
      WHERE o.tenant_id = ? AND o.status = 'created'
      GROUP BY o.id, o.status
      HAVING ready_items > 0 AND ready_items = total_items
    `, [tenantId]);

    console.log(`🔥 Órdenes ultra encontradas:`, allOrders);

    if (allOrders.length > 0) {
      const orderIds = allOrders.map(order => order.id);
      const orderIdsText = orderIds.join(",");
      
      await conn.query(`
        UPDATE orders SET status = 'completed' 
        WHERE id IN (${orderIdsText}) AND tenant_id = ?
      `, [tenantId]);
      
      console.log(`🔥 ${allOrders.length} órdenes marcadas como completadas ULTRA AGRESIVAMENTE!`);
    } else {
      console.log(`ℹ️ No hay órdenes para actualización ultra agresiva`);
    }

    return allOrders.length;
  } catch (error) {
    console.error(`❌ ERROR en ultraForceUpdateCompletedOrdersDB:`, error);
    throw error;
  } finally {
    conn.release();
  }
};

exports.getInvoiceIdFromOrderIdsDB = async (orderIds, tenantId) => {
  const conn = await getMySqlPromiseConnection();
  try {

    const orderIdsText = orderIds.join(",");

    const sql = `
    SELECT
      HEX(AES_ENCRYPT(hex(invoice_id), ?)) as invoice_id,
      customer_id
    FROM
      orders o
    WHERE
      id IN (${orderIdsText}) AND tenant_id = ?
    LIMIT
      1
    `;

    const [result] = await conn.query(sql, [CONFIG.ENCRYPTION_KEY, tenantId]);

    return result[0];
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    conn.release();
  }
};

exports.getEncryptedInvoiceIdDB = async (invoiceId, tenantId) => {
  const conn = await getMySqlPromiseConnection();
  try {

    const sql = `
    SELECT
      HEX(AES_ENCRYPT(hex(invoice_id), ?)) as invoice_id,
      customer_id
    FROM
      orders o
    WHERE
      invoice_id = ? AND tenant_id = ?
    LIMIT
      1
    `;

    const [result] = await conn.query(sql, [CONFIG.ENCRYPTION_KEY, invoiceId, tenantId]);

    return result[0];
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    conn.release();
  }
};

exports.checkInvoiceIdDB = async (encryptedInvoiceId) => {
  const conn = await getMySqlPromiseConnection();
  try {

    const sql = `
    SELECT
      invoice_id,
      customer_id
    FROM
      orders o
    WHERE
      AES_DECRYPT(UNHEX(?), ?) = HEX(invoice_id)
    LIMIT
      1
    `;

    const [result] = await conn.query(sql, [encryptedInvoiceId, CONFIG.ENCRYPTION_KEY]);

    return result[0];
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    conn.release();
  }
};

exports.getOrdersPaymentSummaryDB = async (orderIdsToFindSummary, tenantId) => {
  const conn = await getMySqlPromiseConnection();
  try {

    const sql = `
    SELECT
      o.id,
      o.date,
      o.delivery_type,
      o.customer_type,
      o.customer_id,
      c. \`name\` AS customer_name,
      o.table_id,
      st.table_title,
      st. \`floor\`,
      o.status,
      o.payment_status,
      o.token_no
    FROM
      orders o
      LEFT JOIN customers c ON o.customer_id = c.phone AND c.tenant_id = o.tenant_id
      LEFT JOIN store_tables st ON o.table_id = st.id
    WHERE
      date >= DATE_SUB(NOW(), INTERVAL 1 DAY)
      AND date <= DATE_ADD(NOW(), INTERVAL 1 DAY)
      AND o.status NOT IN ('completed', 'cancelled')
      AND o.id IN (${orderIdsToFindSummary}) AND o.tenant_id = ?
    `;

    const [kitchenOrders] = await conn.query(sql, [tenantId]);

    let kitchenOrdersItems = [];
    let addons = [];

    if(kitchenOrders.length > 0) {
      const orderIds = kitchenOrders.map(o=>o.id).join(",");
      const sql2 = `
      SELECT
        oi.id,
        oi.order_id,
        oi.item_id,
        mi.title AS item_title,
        oi.variant_id,
        miv.title as variant_title,
        miv.price as variant_price,
        mi.price,
        mi.tax_id,
        t.title as tax_title,
        t.rate as tax_rate,
        t.type as tax_type,
        oi.quantity,
        oi.status,
        oi.date,
        oi.addons,
        oi.notes
      FROM
        order_items oi
        LEFT JOIN menu_items mi ON oi.item_id = mi.id
        LEFT JOIN menu_item_variants miv ON oi.item_id = miv.item_id AND oi.variant_id = miv.id
        LEFT JOIN taxes t ON mi.tax_id = t.id

      WHERE oi.order_id IN (${orderIds}) AND oi.status NOT IN ('cancelled')
      `
      const [kitchenOrdersItemsResult] = await conn.query(sql2);
      kitchenOrdersItems = kitchenOrdersItemsResult;

      const addonIds = [...new Set([...kitchenOrdersItems.flatMap((o)=>o.addons?JSON.parse(o?.addons):[])])].join(",");
      const [addonsResult] = addonIds ? await conn.query(`SELECT id, item_id, title, price FROM menu_item_addons WHERE id IN (${addonIds});`):[]
      addons = addonsResult;
    }


    return {
      kitchenOrders,
      kitchenOrdersItems,
      addons
    }

  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    conn.release();
}
};

exports.createInvoiceDB = async (subtotal, taxTotal, serviceChargeTotal, total, date, selectedPaymentType, tenantId, cashSessionId = null) => {
  const conn = await getMySqlPromiseConnection();
  try {
    await conn.beginTransaction();

    let invoiceId = 0;
    let attempts = 0;
    const maxAttempts = 5;

    while (attempts < maxAttempts) {
      try {
        // Obtener el siguiente ID de factura
        const [invoiceSequence] = await conn.query("SELECT sequence_no FROM invoice_sequences WHERE tenant_id = ? LIMIT 1 FOR UPDATE", [tenantId]);
        invoiceId = invoiceSequence[0]?.sequence_no || 0;

        // Verificar si ya existe una factura con este ID
        const [existingInvoice] = await conn.query("SELECT id FROM invoices WHERE id = ? AND tenant_id = ?", [invoiceId + 1, tenantId]);
        
        if (existingInvoice.length > 0) {
          // Si ya existe, obtener el ID máximo actual y usar el siguiente
          const [maxId] = await conn.query("SELECT MAX(id) as max_id FROM invoices WHERE tenant_id = ?", [tenantId]);
          invoiceId = (maxId[0]?.max_id || 0) + 1;
          console.log(`🔄 FACTURA: ID ${invoiceId - 1} ya existe, usando ID ${invoiceId}`);
        } else {
          invoiceId += 1;
        }

        const sql = `
        INSERT INTO invoices
        (id, sub_total, tax_total, service_charge_total, total, created_at, payment_type_id, cash_register_id, tenant_id)
        VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        await conn.query(sql, [invoiceId, subtotal, taxTotal, serviceChargeTotal, total, date, selectedPaymentType, cashSessionId, tenantId]);

        // Actualizar la secuencia con el ID usado
        await conn.query("INSERT INTO invoice_sequences ( sequence_no, tenant_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE sequence_no = VALUES(sequence_no);", [invoiceId, tenantId]);

        console.log(`✅ FACTURA: Creada exitosamente con ID ${invoiceId} para tenant ${tenantId}`);
        break; // Salir del loop si fue exitoso

      } catch (insertError) {
        attempts++;
        
        if (insertError.code === 'ER_DUP_ENTRY' && attempts < maxAttempts) {
          console.log(`⚠️ FACTURA: Intento ${attempts} falló por ID duplicado, reintentando...`);
          // Esperar un poco antes del siguiente intento
          await new Promise(resolve => setTimeout(resolve, 100));
          continue;
        } else {
          throw insertError;
        }
      }
    }

    if (attempts >= maxAttempts) {
      throw new Error(`No se pudo crear la factura después de ${maxAttempts} intentos`);
    }

    await conn.commit();

    return invoiceId;
  } catch (error) {
    console.error(`❌ ERROR creando factura:`, error);
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

exports.completeOrdersAndSaveInvoiceIdDB = async (orderIds, invoiceId, tenantId) => {
  const conn = await getMySqlPromiseConnection();
  try {

    const orderIdsText = orderIds.join(",");

    const sql = `
    UPDATE orders SET
    status = 'completed', payment_status = 'paid', invoice_id = ?
    WHERE id IN (${orderIdsText}) AND tenant_id = ?;
    `;

    await conn.query(sql, [invoiceId, tenantId]);

    return;
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    conn.release();
  }
}
