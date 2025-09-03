import ApiClient from "../helpers/ApiClient";

export async function getOrders() {
    try {
        const res = await ApiClient.get("/api/v1/orders");
        return res;
    } catch (error) {
        throw error;
    }
}

export async function getOrdersInit() {
    try {
        const res = await ApiClient.get("/api/v1/orders/init");
        return res;
    } catch (error) {
        throw error;
    }
}

export async function updateKitchenOrderItemStatus(
    orderItemId,
    status
) {
    try {
        const response = await ApiClient.post(`/api/v1/orders/update-status/${orderItemId}`, {
            status
        });
        return response;
    } catch (error) {
        throw error;
    }
}

/**
 * @param {Array<Number>} orderIds - list of orders to cancel
 *  */
export async function cancelKitchenOrder(
    orderIds,
) {
    try {
        const response = await ApiClient.post(`/api/v1/orders/cancel`, {
            orderIds
        });
        return response;
    } catch (error) {
        throw error;
    }
}

/**
 * @param {Array<Number>} orderIds - list of orders to cancel
 *  */
export async function completeKitchenOrder(
    orderIds,
) {
    try {
        const response = await ApiClient.post(`/api/v1/orders/complete`, {
            orderIds
        });
        return response;
    } catch (error) {
        throw error;
    }
}

export async function getCompleteOrderPaymentSummary(orderIds) {
    try {
        const res = await ApiClient.post("/api/v1/orders/complete-order-payment-summary", {
            orderIds
        });
        return res;
    } catch (error) {
        throw error;
    }
}

export async function getInvoiceIdFromOrderId(orderIds) {
    try {
        const res = await ApiClient.post("/api/v1/orders/get-invoice-id", {
            orderIds
        });
        return res;
    } catch (error) {
        throw error;
    }
}

/**
 * @param {Array<Number>} orderIds - list of orders to cancel
 * @param {Number} subTotal
 * @param {Number} taxTotal
 * @param {Number} total
 *  */
export async function payAndCompleteKitchenOrder(
    orderIds,
    subTotal,
    taxTotal,
    serviceChargeTotal,
    total,
    selectedPaymentType
) {
    try {
        const response = await ApiClient.post(`/api/v1/orders/complete-and-pay-order`, {
            orderIds,
            subTotal, taxTotal, serviceChargeTotal, total,
            selectedPaymentType
        });
        return response;
    } catch (error) {
        throw error;
    }
}

// NUEVA FUNCIÓN AGRESIVA - Forzar actualización de órdenes completadas
export async function forceUpdateCompletedOrders() {
    try {
        const response = await ApiClient.post(`/api/v1/orders/force-update-completed`);
        return response;
    } catch (error) {
        throw error;
    }
}

// FUNCIÓN ULTRA AGRESIVA - Forzar actualización ULTRA de órdenes completadas
export async function ultraForceUpdateCompletedOrders() {
    try {
        const response = await ApiClient.post(`/api/v1/orders/ultra-force-update-completed`);
        return response;
    } catch (error) {
        throw error;
    }
}
