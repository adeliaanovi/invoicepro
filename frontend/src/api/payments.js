import api from "./axios";

export const getPaymentReport = async (params = {}) => {
    const response = await api.get("/payments/report", { params });
    return response.data;
};
