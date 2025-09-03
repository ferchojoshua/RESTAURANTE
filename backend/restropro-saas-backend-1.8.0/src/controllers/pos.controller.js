const {
  getCategoriesDB,
  getPaymentTypesDB,
  getPrintSettingDB,
  getStoreSettingDB,
  getStoreTablesDB,
  getServiceChargeDB,
} = require("../services/settings.service");
const {
  getAllMenuItemsDB,
  getAllAddonsDB,
  getAllVariantsDB,
  getAllRecipeItemsDB,
} = require("../services/menu_item.service");
const { createOrderDB, getPOSQROrdersCountDB, getPOSQROrdersDB, updateQROrderStatusDB, cancelAllQROrdersDB } = require("../services/pos.service");
const { createInvoiceDB } = require("../services/orders.service");
const { getCurrentCashSessionDB, addCashTransactionDB } = require("../services/cash_register.service");
//const { createPrintJobsForOrderDB } = require("../services/printer_routing.service");

// Función auxiliar para selección automática de impresoras
async function selectBestAvailablePrinter() {
  console.log("⚠️ No hay impresora configurada en la estación, seleccionando automáticamente...");
  const { detectUSBPrinters } = require('../services/usb_printer.service');
  
  try {
    const availablePrinters = await detectUSBPrinters();
    console.log(`🔍 ${availablePrinters.length} impresoras detectadas para selección automática`);
    
    if (availablePrinters.length === 0) {
      throw new Error("No se detectaron impresoras");
    }
    
    // Prioridad de selección automática:
    // 1. Impresoras POS/térmicas (mejores para tickets)
    // 2. Impresoras locales (más rápidas)
    // 3. Impresoras USB
    // 4. Cualquier impresora física
    // 5. Cualquier impresora disponible
    
    let selectedPrinter = null;
    
    // Prioridad 1: Impresoras POS/térmicas
    selectedPrinter = availablePrinters.find(p => 
      p.name && p.isPOSPrinter && !p.isVirtual
    );
    
    // Prioridad 2: Impresoras locales no virtuales
    if (!selectedPrinter) {
      selectedPrinter = availablePrinters.find(p => 
        p.name && p.connectionType === 'local' && !p.isVirtual
      );
    }
    
    // Prioridad 3: Impresoras USB
    if (!selectedPrinter) {
      selectedPrinter = availablePrinters.find(p => 
        p.name && p.connectionType === 'usb' && !p.isVirtual
      );
    }
    
    // Prioridad 4: Cualquier impresora física
    if (!selectedPrinter) {
      selectedPrinter = availablePrinters.find(p => 
        p.name && !p.isVirtual
      );
    }
    
    // Último recurso: la primera impresora disponible
    if (!selectedPrinter && availablePrinters.length > 0) {
      selectedPrinter = availablePrinters[0];
    }
    
    if (selectedPrinter) {
      console.log(`✅ Impresora seleccionada automáticamente: ${selectedPrinter.name} (${selectedPrinter.connectionType})`);
      return selectedPrinter.name;
    } else {
      throw new Error("No se pudo seleccionar ninguna impresora automáticamente");
    }
    
  } catch (error) {
    console.log("❌ Error en selección automática:", error.message);
    throw error;
  }
}

// Helper function to get payment type title
async function getPaymentTypeTitle(paymentTypeId, tenantId) {
  const { getMySqlPromiseConnection } = require("../config/mysql.db");
  const conn = await getMySqlPromiseConnection();
  try {
    const [result] = await conn.query(
      "SELECT title FROM payment_types WHERE id = ? AND tenant_id = ? LIMIT 1",
      [paymentTypeId, tenantId]
    );
    return result[0]?.title || null;
  } catch (error) {
    console.error(error);
    return null;
  } finally {
    conn.release();
  }
}

exports.getPOSInitData = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;

    const [categories, paymentTypes, printSettings, storeSettings, storeTables, serviceCharge] = await Promise.all([
      getCategoriesDB(tenantId),
      getPaymentTypesDB(true, tenantId),
      getPrintSettingDB(tenantId),
      getStoreSettingDB(tenantId),
      getStoreTablesDB(tenantId),
      getServiceChargeDB(tenantId)
    ]);

    const [menuItems, addons, variants, recipeItems] = await Promise.all([
      getAllMenuItemsDB(tenantId),
      getAllAddonsDB(tenantId),
      getAllVariantsDB(tenantId),
      getAllRecipeItemsDB(tenantId)
    ]);

    const formattedMenuItems = menuItems.map((item) => {
      const itemAddons = addons.filter((addon) => addon.item_id == item.id);
      const itemVariants = variants.filter(
        (variant) => variant.item_id == item.id
      );
      const itemRecipeItems = recipeItems.filter(
        (recipeItem) => recipeItem.menu_item_id == item.id
      );

      return {
        ...item,
        addons: [...itemAddons],
        variants: [...itemVariants],
        recipeItems: [...itemRecipeItems]
      };
    });

    return res.status(200).json({
      categories,
      paymentTypes,
      printSettings,
      storeSettings,
      storeTables,
      menuItems: formattedMenuItems,
      serviceCharge
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"), // Translate message
    });
  }
};

exports.createOrder = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;
    const username = req.user.username;
    const {cart, deliveryType, customerType, customerId, tableId, selectedQrOrderItem} = req.body;

    if(cart?.length == 0) {
      return res.status(400).json({
        success: false,
        message: req.__("cart_is_empty") // Translate message
      });
    }

    // Normalizar customerType para que sea compatible con la base de datos
    let normalizedCustomerType = customerType;
    if (customerType === 'DINEIN' || customerType === 'dinein') {
      normalizedCustomerType = 'WALKIN';
    }

    const result = await createOrderDB(tenantId, cart, deliveryType, normalizedCustomerType, customerId?.phone || null, tableId || null, 'pending', null, username);
    const orderId = result.orderId;
    const tokenNo = result.tokenNo;

    // AGREGAR: Crear trabajos de impresión automáticamente para meseros
    try {
      const { createPrintJobsForOrderDB } = require('../services/printer_routing.service');
      const jobsCreated = await createPrintJobsForOrderDB(tenantId, orderId);
      console.log(`🖨️ Creados ${jobsCreated} trabajos de impresión para orden ${orderId} (mesero: ${username})`);
      
      // NUEVO: Ejecutar inmediatamente los trabajos de impresión
      if (jobsCreated > 0) {
        console.log('🖨️ Ejecutando trabajos de impresión automáticamente desde mesero...');
        const { printToUSB } = require('../services/usb_printer.service');
        const { getPendingPrintJobsDB, markPrintJobCompletedDB, markPrintJobFailedDB } = require('../services/printer_routing.service');
        
        // Obtener y procesar trabajos pendientes para esta orden
        const jobs = await getPendingPrintJobsDB(tenantId);
        const orderJobs = jobs.filter(job => job.order_id === orderId);
        
        for (const job of orderJobs) {
          try {
            console.log(`🖨️ Procesando trabajo ${job.id} para estación ${job.station_name} (mesero: ${username})...`);
            
            // Determinar el nombre de la impresora
            let printerName = job.usb_printer_name || job.printer_name;
            
            // Si no hay impresora configurada, seleccionar automáticamente la mejor disponible
            if (!printerName) {
              try {
                printerName = await selectBestAvailablePrinter();
              } catch (error) {
                console.log("⚠️ Saltando impresión - no hay impresoras disponibles");
                continue; // Saltar este trabajo de impresión
              }
            }
            
            console.log(`🖨️ Imprimiendo en: ${printerName}`);
            
            // Imprimir
            const printResult = await printToUSB(printerName, job.content, {
              fontSize: 'large',
              paperWidth: 80
            });
            
            if (printResult.success) {
              await markPrintJobCompletedDB(tenantId, job.id);
              console.log(`✅ Trabajo ${job.id} completado automáticamente (mesero: ${username})`);
            } else {
              throw new Error(printResult.message || 'Error desconocido');
            }
            
          } catch (jobError) {
            console.error(`❌ Error en trabajo ${job.id}:`, jobError);
            await markPrintJobFailedDB(tenantId, job.id, jobError.message);
          }
        }
      }
      
    } catch (printError) {
      console.error('Error creating print jobs for waiter order:', printError);
      // No interrumpir el flujo por errores de impresión
    }

    if(selectedQrOrderItem) {
      await updateQROrderStatusDB(tenantId, selectedQrOrderItem, "completed");
    }

    return res.status(200).json({
      success: true,
      message: req.__("order_created_token", { token: result.tokenNo }), // Translate message
      tokenNo,
      orderId,
    });

  } catch (error) {
    console.error("Error creating order:", error);
    return res.status(500).json({
      success: false,
      message: req.__("error_processing_request_try_later") // Translate message
    });
  }
};


function canPrepareMenuItem(menuItem, quantity = 1) {
  const selectedVariantId = parseInt(menuItem.variant_id);
  const selectedAddonIds = (menuItem.addons_ids || []).map(String);

  const relevantRecipeItems = menuItem.recipeItems.filter((recipe) => {
    if (recipe.variant_id === 0 && recipe.addon_id === 0) return true;
    if (recipe.variant_id > 0 && recipe.variant_id == selectedVariantId) return true;
    if (recipe.addon_id > 0 && selectedAddonIds.includes(String(recipe.addon_id))) return true;
    return false;
  });

  const insufficientIngredients = [];

  for (const recipe of relevantRecipeItems) {
    const currentQty = parseFloat(recipe.current_quantity);
    const requiredQty = parseFloat(recipe.recipe_quantity) * quantity;
    if (currentQty < requiredQty) {
      insufficientIngredients.push({
        itemTitle: menuItem.title,
        variantTitle: menuItem.variant?.title || '',
        addonTitle: recipe.addon_title || '',
        ingredientTitle: recipe.ingredient_title,
        requiredQty,
        currentQty,
      });
    }
  }

  return insufficientIngredients;
}

exports.createOrderAndInvoice = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;
    const username = req.user.username;
    const {cart, deliveryType, customerType, customerId, tableId, netTotal, taxTotal, serviceChargeTotal, total, selectedQrOrderItem, selectedPaymentType} = req.body;

    if(cart?.length == 0) {
      return res.status(400).json({
        success: false,
        message: req.__("cart_is_empty") // Translate message
      });
    }

    // Normalizar customerType para que sea compatible con la base de datos
    let normalizedCustomerType = customerType;
    if (customerType === 'DINEIN' || customerType === 'dinein') {
      normalizedCustomerType = 'WALKIN';
    }

    // Verificar que hay una caja abierta
    const currentSession = await getCurrentCashSessionDB(tenantId);
    if (!currentSession) {
      return res.status(400).json({
        success: false,
        message: req.__("cash_register.no_open_session") // Translate message
      });
    }

    let allInsufficientIngredients = [];

    for (const item of cart) {
      const result = canPrepareMenuItem(item, item.quantity);
      if (result.length > 0) {
        allInsufficientIngredients = [...allInsufficientIngredients, ...result];
      }
    }

    if (allInsufficientIngredients.length > 0) {
      const messages = allInsufficientIngredients.map(i =>
        `‘${i.itemTitle} ${i.variantTitle ? `(${i.variantTitle})` : ''}${i.addonTitle ? ` + ${i.addonTitle}` : ''}’ is missing '${i.ingredientTitle}' (need ${i.requiredQty}, have ${i.currentQty})`
      );

      return res.status(400).json({
        success: false,
        message: "Unavailable: Not enough stock." + "\n" + messages.join("; "),
      });
    }

    // create invoice
    const now = new Date();
    const date = `${now.getFullYear()}-${(now.getMonth()+1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;

    const invoiceId = await createInvoiceDB(netTotal, taxTotal, serviceChargeTotal, total, date, selectedPaymentType, tenantId);
    // create invoice

    const result = await createOrderDB(tenantId, cart, deliveryType, normalizedCustomerType, customerId?.phone || null, tableId || null, 'paid', invoiceId, username, currentSession.id);
    const orderId = result.orderId;
    const tokenNo = result.tokenNo;

    // Registrar transacción en caja si el pago es en efectivo
    const paymentTypeTitle = await getPaymentTypeTitle(selectedPaymentType, tenantId);
    if (paymentTypeTitle && paymentTypeTitle.toLowerCase().includes('cash') || paymentTypeTitle.toLowerCase().includes('efectivo')) {
      await addCashTransactionDB(
        currentSession.id,
        tenantId,
        'sale',
        total,
        'cash',
        invoiceId,
        orderId,
        `Venta - Token #${tokenNo}`,
        username
      );
    }

    // Crear trabajos de impresión automáticamente
    try {
      const jobsCreated = await createPrintJobsForOrderDB(tenantId, orderId);
      console.log(`🖨️ Creados ${jobsCreated} trabajos de impresión para orden ${orderId}`);
      
      // NUEVO: Ejecutar inmediatamente los trabajos de impresión
      if (jobsCreated > 0) {
        console.log('🖨️ Ejecutando trabajos de impresión automáticamente...');
        const { printToUSB } = require('../services/usb_printer.service');
        const { getPendingPrintJobsDB, markPrintJobCompletedDB, markPrintJobFailedDB } = require('../services/printer_routing.service');
        
        // Obtener y procesar trabajos pendientes para esta orden
        const jobs = await getPendingPrintJobsDB(tenantId);
        const orderJobs = jobs.filter(job => job.order_id === orderId);
        
        for (const job of orderJobs) {
          try {
            console.log(`🖨️ Procesando trabajo ${job.id} para estación ${job.station_name}...`);
            
            // Determinar el nombre de la impresora
            let printerName = job.usb_printer_name || job.printer_name;
            
            // Si no hay impresora configurada, seleccionar automáticamente la mejor disponible
            if (!printerName) {
              try {
                printerName = await selectBestAvailablePrinter();
              } catch (error) {
                console.log("⚠️ Saltando impresión - no hay impresoras disponibles");
                continue; // Saltar este trabajo de impresión
              }
            }
            
            console.log(`🖨️ Imprimiendo en: ${printerName}`);
            
            // Imprimir
            const printResult = await printToUSB(printerName, job.content, {
              fontSize: 'large',
              paperWidth: 80
            });
            
            if (printResult.success) {
              await markPrintJobCompletedDB(tenantId, job.id);
              console.log(`✅ Trabajo ${job.id} completado automáticamente`);
            } else {
              throw new Error(printResult.message || 'Error desconocido');
            }
            
          } catch (jobError) {
            console.error(`❌ Error en trabajo ${job.id}:`, jobError);
            await markPrintJobFailedDB(tenantId, job.id, jobError.message);
          }
        }
      }
      
    } catch (printError) {
      console.error('Error creating print jobs:', printError);
      // No interrumpir el flujo por errores de impresión
    }

    if(selectedQrOrderItem) {
      await updateQROrderStatusDB(tenantId, selectedQrOrderItem, "completed");
    }

    return res.status(200).json({
      success: true,
      message: req.__("order_created_token", { token: tokenNo }), // Translate message
      tokenNo,
      orderId,
      invoiceId
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: req.__("error_processing_request_try_later") // Translate message
    });
  }
};

exports.getPOSQROrdersCount = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;

    const totalQROrders = await getPOSQROrdersCountDB(tenantId);
    return res.status(200).json({
      status: true,
      totalQROrders: totalQROrders
    })
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"), // Translate message
    });
  }
};

exports.getPOSQROrders = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;

    const { kitchenOrders, kitchenOrdersItems, addons } = await getPOSQROrdersDB(tenantId);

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

    return res.status(200).json(formattedOrders)
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"), // Translate message
    });
  }
};

exports.updatePOSQROrderStatus = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;
    const orderId = req.params.id;
    const status = req.body.status;

    if(!status) {
      return res.status(400).json({
        success: false,
        message: req.__("please_provide_required_details") // Translate message
      });
    }

    await updateQROrderStatusDB(tenantId, orderId, status);
    return res.status(200).json({
      status: true,
      message: req.__("qr_order_item_status_updated") // Translate message
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"), // Translate message
    });
  }
};

exports.cancelAllQROrders = async (req, res) => {
  try {
    const tenantId = req.user.tenant_id;
    const status = 'cancelled';

    await cancelAllQROrdersDB(tenantId, status);
    return res.status(200).json({
      status: true,
      message: req.__("all_qr_order_items_cleared") // Translate message
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: req.__("something_went_wrong_try_later"), // Translate message
    });
  }
};
