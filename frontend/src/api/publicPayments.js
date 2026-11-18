
import axios from "axios";
import { API_BASE_URL } from "./axios";

export const getPublicPayment = async (token) => {
    const response = await axios.get(
        `${API_BASE_URL}/public/payments/${encodeURIComponent(token)}`,
        {
            headers: {
                Accept: "application/json",
            },
        }
    );

    return response.data;
};

export const submitPublicPaymentProof = async (token, formData) => {
    const response = await axios.post(
        `${API_BASE_URL}/public/payments/${encodeURIComponent(token)}/proofs`,
        formData,
        {
            headers: {
                Accept: "application/json",
            },
        }
    );

    return response.data;
};
