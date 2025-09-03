import ApiClient from "../helpers/ApiClient";

export async function getOrderItemsForSplit(orderIds) {
    try {
        const response = await ApiClient.post("/api/v1/split-bill/order-items", {
            orderIds
        });
        return response;
    } catch (error) {
        throw error;
    }
}

export async function createSplitBill(originalOrderId, splitData) {
    try {
        const response = await ApiClient.post("/api/v1/split-bill/create", {
            originalOrderId,
            splitData
        });
        return response;
    } catch (error) {
        throw error;
    }
}

export async function getSplitBillsByOrder(orderIds) {
    try {
        const response = await ApiClient.post("/api/v1/split-bill/by-order", {
            orderIds
        });
        return response;
    } catch (error) {
        throw error;
    }
}

export async function paySplitBill(splitBillId, paymentTypeId, amountReceived = null, changeAmount = null) {
    try {
        const response = await ApiClient.post("/api/v1/split-bill/pay", {
            splitBillId,
            paymentTypeId,
            amountReceived,
            changeAmount
        });
        return response;
    } catch (error) {
        throw error;
    }
}

export async function deleteSplitBill(splitBillId) {
    try {
        const response = await ApiClient.delete(`/api/v1/split-bill/${splitBillId}`);
        return response;
    } catch (error) {
        throw error;
    }
}

export async function getSplitBillReport(splitBillId) {
    try {
        const response = await ApiClient.get(`/api/v1/split-bill/report/${splitBillId}`);
        return response;
    } catch (error) {
        throw error;
    }
}
