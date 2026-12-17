import api from "./axios";

export const getTaxTypes = async () => {
    const response = await api.get("/tax-types");
    return response.data.data;
};

export const createTaxType = async (data) => {
    const response = await api.post("/tax-types", data);
    return response.data;
};

export const updateTaxType = async (id, data) => {
    const response = await api.put(`/tax-types/${id}`, data);
    return response.data;
};

export const deleteTaxType = async (id) => {
    const response = await api.delete(`/tax-types/${id}`);
    return response.data;
};

export const getTaxRates = async (taxTypeId) => {
    const response = await api.get(
        `/tax-types/${taxTypeId}/rates`
    );
    return response.data.data;
};

export const createTaxRate = async (taxTypeId, data) => {
    const response = await api.post(
        `/tax-types/${taxTypeId}/rates`,
        data
    );
    return response.data;
};

export const updateTaxRate = async (taxTypeId, rateId, data) => {
    const response = await api.put(
        `/tax-types/${taxTypeId}/rates/${rateId}`,
        data
    );
    return response.data;
};

export const deleteTaxRate = async (taxTypeId, rateId) => {
    const response = await api.delete(
        `/tax-types/${taxTypeId}/rates/${rateId}`
    );
    return response.data;
};