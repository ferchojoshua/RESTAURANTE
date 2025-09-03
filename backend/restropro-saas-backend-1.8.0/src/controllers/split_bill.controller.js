const {
  getOrderItemsForSplitDB,
  createSplitBillDB,
  paySplitBillDB,
  deleteSplitBillDB,
} = require("../services/split_bill.service");
const { getMySqlPromiseConnection } = require("../config/mysql.db");

// @desc: Get order items available for splitting from one or more orders
exports.getOrderItemsForSplit = async (req, res) => {
  try {
    const { orderIds } = req.body;
    const { tenant_id } = req.user;

    if (!orderIds || !Array.isArray(orderIds) || orderIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Se requiere un arreglo de IDs de órdenes.",
      });
    }

    const orderItems = await getOrderItemsForSplitDB(orderIds, tenant_id);

    res.status(200).json({
      success: true,
      data: { orderItems },
    });
  } catch (error) {
    console.error("Error en getOrderItemsForSplit:", error);
    res.status(500).json({
      success: false,
      message: "Error interno del servidor.",
    });
  }
};

// @desc: Create a new split bill
exports.createSplitBill = async (req, res) => {
  try {
    const { splitName, items, orderIds } = req.body;
    const { tenant_id, id: user_id } = req.user;

    if (!splitName || !items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Nombre de división y artículos son requeridos.",
      });
    }

    const splitBillId = await createSplitBillDB(splitName, items, orderIds, tenant_id, user_id);

    res.status(200).json({
      success: true,
      data: { splitBillId },
      message: "Cuenta separada creada exitosamente.",
    });
  } catch (error) {
    console.error("Error en createSplitBill:", error);
    res.status(500).json({
      success: false,
      message: "Error interno del servidor.",
    });
  }
};

// @desc: Process payment for a split bill
exports.paySplitBill = async (req, res) => {
  try {
    const { splitBillId, paymentType, amountReceived } = req.body;
    const { tenant_id, id: user_id } = req.user;

    if (!splitBillId || !paymentType) {
      return res.status(400).json({
        success: false,
        message: "ID de cuenta separada y tipo de pago son requeridos.",
      });
    }

    const result = await paySplitBillDB(splitBillId, paymentType, amountReceived, tenant_id, user_id);

    res.status(200).json({
      success: true,
      data: result,
      message: "Pago procesado exitosamente.",
    });
  } catch (error) {
    console.error("Error en paySplitBill:", error);
    res.status(500).json({
      success: false,
      message: "Error interno del servidor.",
    });
  }
};

// @desc: Delete a pending split bill
exports.deleteSplitBill = async (req, res) => {
  try {
    const { splitBillId } = req.params;
    const { tenant_id } = req.user;

    if (!splitBillId) {
      return res.status(400).json({
        success: false,
        message: "ID de cuenta separada es requerido.",
      });
    }

    await deleteSplitBillDB(splitBillId, tenant_id);

    res.status(200).json({
      success: true,
      message: "Cuenta separada eliminada exitosamente.",
    });
  } catch (error) {
    console.error("Error en deleteSplitBill:", error);
    res.status(500).json({
      success: false,
      message: "Error interno del servidor.",
    });
  }
};
