import api from "./axios";

export const getRecurringPayments = async () => {
    const response = await api.get("/recurring-payments");
    return response.data;
};

export const cancelRecurringPayment = async (id) => {
    const response = await api.post(
        `/recurring-payments/${id}/cancel`
    );
    return response.data;
};
