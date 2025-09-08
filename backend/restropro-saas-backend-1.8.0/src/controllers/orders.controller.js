const { getOrdersDB, updateOrderItemStatusDB, cancelOrderDB, completeOrderDB, getOrdersPaymentSummaryDB, createInvoiceDB, completeOrdersAndSaveInvoiceIdDB, getInvoiceIdFromOrderIdsDB, getEncryptedInvoiceIdDB, forceUpdateCompletedOrdersDB, ultraForceUpdateCompletedOrdersDB } = require("../services/orders.service");
const { getSplitBillsByOrderDB } = require("../services/split_bill.service");
const {
  getPaymentTypesDB,
  getPrintSettingDB,
  getStoreSettingDB,
  getServiceChargeDB,
} = require("../services/settings.service");
const { getMySqlPromiseConnection } = require("../config/mysql.db");

exports.getOrders = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;

    const {kitchenOrders,kitchenOrdersItems,addons} = await getOrdersDB(tenantId);

    const formattedOrders = kitchenOrders.map((order)=>{
      const orderItems = kitchenOrdersItems.filter((oi)=>oi.order_id == order.id);

      orderItems.forEach((oi, index)=>{
        const addonsIds = oi?.addons ? JSON.parse(oi?.addons) : null;

        if(addonsIds) {
          const itemAddons = addonsIds.map((addonId)=>{
            const addon = addons.filter((a)=>a.id == addonId);
            return addon[0];
          });
          orderItems[index].addons = [...itemAddons];
        }
      });

      return {
        ...order,
        items: orderItems
      }
    })

    // group orders based on table id
    let ordersGroupedByTable = [];

    for (const order of formattedOrders) {
        const tableId = order.table_id;

        if(!tableId) {
            ordersGroupedByTable.push({
                table_id: tableId,
                table_title: order.table_title,
                floor: order.floor,
                orders: [{...order}],
                order_ids: [order.id],
            })
            continue;
        }

        const orderIndex = ordersGroupedByTable.findIndex(o=>o.table_id==tableId);
        if(orderIndex == -1) {
            ordersGroupedByTable.push({
                table_id: tableId,
                table_title: order.table_title,
                floor: order.floor,
                orders: [{...order}],
                order_ids: [order.id],
            })
        } else {
            ordersGroupedByTable[orderIndex].orders.push({...order})
            ordersGroupedByTable[orderIndex].order_ids.push(order.id)
        }
    }

    // Obtener split bills para cada grupo de órdenes
    for (const group of ordersGroupedByTable) {
        try {
            const splitBills = await getSplitBillsByOrderDB(tenantId, group.order_ids);
            group.splitBills = splitBills || [];
        } catch (error) {
            console.error('Error loading split bills:', error);
            group.splitBills = [];
        }
    }

    return res.status(200).json(ordersGroupedByTable);
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"), // Translate message
    });
  }
};

exports.getOrdersInit = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;
    const [paymentTypes, printSettings, storeSettings] = await Promise.all([
      getPaymentTypesDB(true, tenantId),
      getPrintSettingDB(tenantId),
      getStoreSettingDB(tenantId),
    ]);

    return res.status(200).json({
      paymentTypes,
      printSettings,
      storeSettings,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"), // Translate message
    });
  }
};

exports.updateKitchenOrderItemStatus = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;
    const orderItemId = req.params.id;
    const { status } = req.body

    if(!status) {
      return res.status(400).json({
        success: false,
        message: req.__("invalid_request") // Translate message
      });
    }

    await updateOrderItemStatusDB(orderItemId, status, tenantId)

    return res.status(200).json({
      success: true,
      message: req.__("order_item_status_updated") // Translate message
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"), // Translate message
    });
  }
};

exports.cancelKitchenOrder = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;
    const { orderIds } = req.body

    if(!orderIds || orderIds?.length == 0) {
      return res.status(400).json({
        success: false,
        message: req.__("invalid_request") // Translate message
      });
    }

    await cancelOrderDB(orderIds, tenantId);

    return res.status(200).json({
      success: true,
      message: req.__("order_cancelled_successfully") // Translate message
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"), // Translate message
    });
  }
};

exports.completeKitchenOrder = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;
    const { orderIds } = req.body

    if(!orderIds || orderIds?.length == 0) {
      return res.status(400).json({
        success: false,
        message: req.__("invalid_request") // Translate message
      });
    }

    await completeOrderDB(orderIds, tenantId);

    return res.status(200).json({
      success: true,
      message: req.__("order_completed_successfully") // Translate message
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"), // Translate message
    });
  }
};

exports.getOrdersPaymentSummary = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;
    const orderIds = req.body.orderIds;

    if(!orderIds || orderIds?.length == 0) {
      return res.status(400).JSON({
        success: false,
        message: req.__("invalid_request") // Translate message
      });
    }

    const orderIdsParams = orderIds.join(",");

    const [ordersPaymentSummaryData, applicableServiceChargePercentage] = await Promise.all([
      getOrdersPaymentSummaryDB(orderIdsParams, tenantId),
      getServiceChargeDB(tenantId),
    ]);

    const { kitchenOrders, kitchenOrdersItems, addons } = ordersPaymentSummaryData;


    const formattedOrders = kitchenOrders.map((order)=>{
      const orderItems = kitchenOrdersItems.filter((oi)=>oi.order_id == order.id);

      orderItems.forEach((oi, index)=>{
        const addonsIds = oi?.addons ? JSON.parse(oi?.addons) : null;

        if(addonsIds) {
          const itemAddons = addonsIds.map((addonId)=>{
            const addon = addons.filter((a)=>a.id == addonId);
            return addon[0];
          });
          orderItems[index].addons = [...itemAddons];
        }
      });

      return {
        ...order,
        items: orderItems
      }
    })


    // calculate summary
    let subtotal = 0;
    let taxTotal = 0;
    let serviceChargeTotal = 0;
    let total = 0;

    for (const order of formattedOrders) {
      const items = order.items;

      for (let index = 0; index < items.length; index++) {
        const item = items[index];

        const { variant_price, price, tax_rate, tax_type: taxType, quantity, addons } = item;

        const taxRate = Number(tax_rate);
        let addonsTotal = 0;
        if(addons) {
          for (const addon of addons) {
            addonsTotal += Number(addon.price)
          }
        }

        const itemPrice = ((Number(variant_price?variant_price:price) + addonsTotal) * Number(quantity));

        if (taxType == "exclusive") {
          const tax = (itemPrice * taxRate) / 100;
          const priceWithTax = itemPrice + tax;

          taxTotal += tax;
          subtotal += itemPrice;
          total += priceWithTax;
        } else if (taxType == "inclusive") {
          const tax = itemPrice - (itemPrice * (100 / (100 + taxRate)));
          const priceWithoutTax = itemPrice - tax;

          taxTotal += tax;
          subtotal += priceWithoutTax;
          total += itemPrice;
        } else {
          subtotal += itemPrice;
          total += itemPrice;
        }
      }

    }

    // Calculate Total Service charge % from items total
    if (applicableServiceChargePercentage) {
      let serviceCharge = (Number(subtotal) * Number(applicableServiceChargePercentage)) / 100;
      serviceChargeTotal += serviceCharge;
      total += serviceCharge;
    }
    // calculate summary



    return res.status(200).json({
      subtotal,
      taxTotal,
      serviceChargeTotal,
      total,
      orders: formattedOrders
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"), // Translate message
    });
  }
};

exports.payAndCompleteKitchenOrder = async (req, res) => {
  try {
    console.log('💰 PAGO - Datos recibidos:', {
      user: req.user,
      body: req.body,
      params: req.params,
      query: req.query
    });

    const tenantId = req.user.tenant_id;
    const { orderIds, subTotal, taxTotal, serviceChargeTotal, total, selectedPaymentType } = req.body;

    console.log('💰 PAGO - Datos procesados:', {
      tenantId,
      orderIds,
      subTotal,
      taxTotal,
      serviceChargeTotal,
      total,
      selectedPaymentType
    });

    if(!orderIds || orderIds?.length == 0) {
      console.log('❌ PAGO - Error: orderIds vacío o inválido');
      return res.status(400).json({
        success: false,
        message: req.__("invalid_request") // Translate message
      });
    }

    // 💰 VALIDAR QUE LA CAJA ESTÉ ABIERTA
    const { isCashRegisterOpenDB, getCurrentCashSessionDB } = require("../services/cash_register.service");
    
    // 🔍 Verificar si la caja está abierta
    const conn = await getMySqlPromiseConnection();
    console.log('🔍 Verificando caja abierta para tenant:', tenantId);
    
    const [registers] = await conn.query(`
        SELECT id, opened_by, opened_at, status 
        FROM cash_registers 
        WHERE tenant_id = ? AND status = 'open'
        LIMIT 1
    `, [tenantId]);
    
    console.log('💰 Cajas abiertas encontradas:', registers);
    conn.release();

    if (registers.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No se pueden procesar pagos porque la caja está cerrada. Por favor, abra la caja primero."
      });
    }

    // 📊 Obtener ID de la caja abierta
    const cashRegisterId = registers[0].id;

    const now = new Date();
    const date = `${now.getFullYear()}-${(now.getMonth()+1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;

    // Crear factura vinculada a la caja abierta
    console.log('💰 Creando factura con cash_register_id:', cashRegisterId);
    const invoiceId = await createInvoiceDB(
        subTotal, 
        taxTotal, 
        serviceChargeTotal, 
        total, 
        date, 
        selectedPaymentType, 
        tenantId, 
        cashRegisterId // Usar el ID de la caja abierta
    );

    await completeOrdersAndSaveInvoiceIdDB(orderIds, invoiceId, tenantId);

    // get encrypted invoice id and customer id.
    const result = await getEncryptedInvoiceIdDB(invoiceId, tenantId);

    // 🔄 EMITIR EVENTO PARA ACTUALIZAR CAJA REGISTRADORA
    const { getSocketInstance } = require("../utils/socket");
    const io = getSocketInstance();
    if (io) {
        io.to(`tenant_${tenantId}`).emit('cash_register_updated', {
            registerId: cashRegisterId,
            invoiceId: invoiceId,
            total: total,
            paymentType: selectedPaymentType
        });
        console.log('📡 Evento cash_register_updated emitido para tenant:', tenantId);
    }

    return res.status(200).json({
      success: true,
      message: req.__("order_completed_successfully"), // Translate message
      invoiceId: result?.invoice_id || null,
      customerId: result?.customer_id || null,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"), // Translate message
    });
  }
};

exports.getInvoiceIdFromOrderId = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;
    const { orderIds } = req.body

    if(!orderIds || orderIds?.length == 0) {
      return res.status(400).json({
        success: false,
        message: req.__("invalid_request") // Translate message
      });
    }

    const result = await getInvoiceIdFromOrderIdsDB(orderIds, tenantId);

    return res.status(200).json({
      invoiceId: result?.invoice_id || null,
      customerId: result?.customer_id || null,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"), // Translate message
    });
  }
};

// IMPORTANTE: ENDPOINT DE DEBUGGING - NO USAR EN PRODUCCIÓN
// NUEVO ENDPOINT AGRESIVO - Forzar actualización de órdenes completadas
exports.forceUpdateCompletedOrders = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;
    console.log(`🚀 ENDPOINT LLAMADO: Forzar actualización de órdenes completadas para tenant ${tenantId}`); // DEBUG - REMOVER EN PROD
    
    const updatedCount = await forceUpdateCompletedOrdersDB(tenantId);
    
    return res.status(200).json({
      success: true,
      message: `Se actualizaron ${updatedCount} órdenes automáticamente`,
      updatedCount
    });
  } catch (error) {
    console.error(`❌ ERROR en forceUpdateCompletedOrders:`, error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"),
    });
  }
};

// CRÍTICO: ENDPOINT ULTRA AGRESIVO DE DEBUGGING - NUNCA USAR EN PRODUCCIÓN
// ENDPOINT ULTRA AGRESIVO - Forzar actualización de TODAS las órdenes con items listos
exports.ultraForceUpdateCompletedOrders = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;
    console.log(`🔥 ENDPOINT ULTRA LLAMADO: Forzar actualización ULTRA de órdenes completadas para tenant ${tenantId}`); // DEBUG - REMOVER EN PROD
    
    const updatedCount = await ultraForceUpdateCompletedOrdersDB(tenantId);
    
    return res.status(200).json({
      success: true,
      message: `Se actualizaron ${updatedCount} órdenes ULTRA AGRESIVAMENTE`,
      updatedCount
    });
  } catch (error) {
    console.error(`❌ ERROR en ultraForceUpdateCompletedOrders:`, error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"),
    });
  }
};
