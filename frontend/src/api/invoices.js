import api from "./axios";

export const getInvoices = async () => {
    const response = await api.get("/invoices");
    return response.data;
};

export const getInvoice = async (id) => {
    const response = await api.get(`/invoices/${id}`);
    return response.data;
};

export const createInvoice = async (data) => {
    const response = await api.post("/invoices", data);
    return response.data;
};

export const updateInvoice = async (id, data) => {
    const response = await api.put(`/invoices/${id}`, data);
    return response.data;
};

export const deleteInvoice = async (id) => {
    const response = await api.delete(`/invoices/${id}`);
    return response.data;
};

export const sendInvoiceEmail = async (id) => {
    const response = await api.post(`/invoices/${id}/send`);
    return response.data;
};


// Gmail-specific path; does not alter the existing SMTP send endpoint.
export const sendInvoiceViaGmail = async (id, pdfBlob, invoiceNumber) => {
    const form = new FormData();
    const safeNumber = String(invoiceNumber || "invoice").replace(/[^A-Za-z0-9._-]/g, "_");
    form.append("pdf", pdfBlob, `Invoice-${safeNumber}.pdf`);
    // Axios/browser sets multipart boundary. Never force Content-Type manually.
    const response = await api.post(`/invoices/${id}/send-gmail`, form);
    return response.data;
};
