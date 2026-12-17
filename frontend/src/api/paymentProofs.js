
import api from "./axios";

// Mengambil seluruh bukti transfer milik suatu invoice.
export const getInvoicePaymentProofs = async (invoiceId) => {
    const response = await api.get(
        `/invoices/${invoiceId}/payment-proofs`
    );

    return response.data;
};

// Mengambil file bukti transfer secara privat.
// Dapat digunakan untuk preview gambar maupun PDF.
export const getInvoicePaymentProofFile = async (
    invoiceId,
    proofId
) => {
    const response = await api.get(
        `/invoices/${invoiceId}/payment-proofs/${proofId}/download`,
        {
            responseType: "blob",
        }
    );

    return response.data;
};

// Menyetujui bukti transfer.
export const approvePaymentProof = async (
    invoiceId,
    proofId
) => {
    const response = await api.post(
        `/invoices/${invoiceId}/payment-proofs/${proofId}/approve`
    );

    return response.data;
};

// Menolak bukti transfer dengan alasan.
export const rejectPaymentProof = async (
    invoiceId,
    proofId,
    rejectionReason
) => {
    const response = await api.post(
        `/invoices/${invoiceId}/payment-proofs/${proofId}/reject`,
        {
            rejection_reason: rejectionReason,
        }
    );

    return response.data;
};
