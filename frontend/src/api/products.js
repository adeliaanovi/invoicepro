import api from "./axios";

export const getProducts = async () => {
    const response = await api.get("/products");
    return response.data;
};

export const createProduct = async (data) => {
    // Jika data mengandung file gambar, gunakan FormData
    if (data instanceof FormData) {
        const response = await api.post("/products", data, {
            headers: { "Content-Type": "multipart/form-data" },
        });
        return response.data;
    }
    const response = await api.post("/products", data);
    return response.data;
};

export const updateProduct = async (id, data) => {
    // Jika data mengandung file gambar, gunakan FormData + method spoofing
    if (data instanceof FormData) {
        data.append("_method", "PUT");
        const response = await api.post(`/products/${id}`, data, {
            headers: { "Content-Type": "multipart/form-data" },
        });
        return response.data;
    }
    const response = await api.put(`/products/${id}`, data);
    return response.data;
};

export const deleteProduct = async (id) => {
    const response = await api.delete(`/products/${id}`);
    return response.data;
};
