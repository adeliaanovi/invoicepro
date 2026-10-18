import api from "./axios";


export const getCustomers = async () => {

    const response = await api.get("/customers");

    return response.data.customers;

};



export const createCustomer = async (data) => {

    const response = await api.post(
        "/customers",
        data
    );

    return response.data.customer;

};



export const updateCustomer = async (id, data) => {

    const response = await api.put(
        `/customers/${id}`,
        data
    );

    return response.data.customer;

};



export const deleteCustomer = async (id) => {

    const response = await api.delete(
        `/customers/${id}`
    );

    return response.data;

};