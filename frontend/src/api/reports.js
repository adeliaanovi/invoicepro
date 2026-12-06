import api from "./axios";

export const getReportSummary = async (params = {}) => {
    const response = await api.get("/reports/summary", { params });
    return response.data;
};

export const getSalesReport = async (params = {}) => {
    const response = await api.get("/reports/sales", { params });
    return response.data;
};

export const getCustomerReport = async (params = {}) => {
    const response = await api.get("/reports/customers", { params });
    return response.data;
};

export const getProductReport = async (params = {}) => {
    const response = await api.get("/reports/products", { params });
    return response.data;
};
export const exportBusinessReport = async (params = {}) => {
    const response = await api.get("/financial-reports/export", {
        params,
        responseType: "blob",
    });

    return response.data;
};