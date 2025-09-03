import ApiClient from "../helpers/ApiClient";

export async function openCashRegister(openingBalance, openingNotes) {
    try {
        const response = await ApiClient.post("/api/v1/cash-register/open", {
            openingBalance,
            openingNotes
        });
        return response;
    } catch (error) {
        throw error;
    }
}

export async function closeCashRegister(sessionId, closingBalance, denominations, closingNotes, expectedBalance = 0) {
    try {
        const response = await ApiClient.post("/api/v1/cash-register/close", {
            sessionId,
            closingBalance,
            expectedBalance,
            denominations,
            closingNotes
        });
        return response;
    } catch (error) {
        throw error;
    }
}

export async function getCurrentSession() {
    try {
        const response = await ApiClient.get("/api/v1/cash-register/current");
        return response;
    } catch (error) {
        throw error;
    }
}

export async function addCashTransaction(sessionId, transactionType, amount, paymentMethod, description, invoiceId, orderId) {
    try {
        const response = await ApiClient.post("/api/v1/cash-register/transaction", {
            sessionId,
            transactionType,
            amount,
            paymentMethod,
            description,
            invoiceId,
            orderId
        });
        return response;
    } catch (error) {
        throw error;
    }
}

export async function getSessionReport(sessionId) {
    try {
        const response = await ApiClient.get(`/api/v1/cash-register/report/${sessionId}`);
        return response;
    } catch (error) {
        throw error;
    }
}

export async function getSessionsHistory(limit = 50, offset = 0) {
    try {
        const response = await ApiClient.get(`/api/v1/cash-register/history?limit=${limit}&offset=${offset}`);
        return response;
    } catch (error) {
        throw error;
    }
}

export async function calculateExpectedBalance(sessionId) {
    try {
        const response = await ApiClient.get(`/api/v1/cash-register/calculate/${sessionId}`);
        return response;
    } catch (error) {
        throw error;
    }
}

export async function closeDayAll(closingNotes) {
    try {
        const response = await ApiClient.post("/api/v1/cash-register/close-day", {
            closingNotes
        });
        return response;
    } catch (error) {
        throw error;
    }
}
