
import api from "./axios";

// =========================================================
// GET COMPANY PROFILE
// =========================================================

export async function getCompanyProfile() {
    const response = await api.get("/company-profile");
    return response.data;
}

// =========================================================
// CREATE COMPANY PROFILE
// =========================================================

export async function createCompanyProfile(data) {
    const response = await api.post(
        "/company-profile",
        data
    );

    return response.data;
}

// =========================================================
// UPDATE COMPANY PROFILE
// =========================================================

export async function updateCompanyProfile(data) {
    const response = await api.patch(
        "/company-profile",
        data
    );

    return response.data;
}

// =========================================================
// UPLOAD COMPANY LOGO
// Backend field: logo
// =========================================================

export async function uploadCompanyLogo(file) {
    const formData = new FormData();
    formData.append("logo", file);

    const response = await api.post(
        "/company-profile/logo",
        formData
    );

    return response.data;
}

// =========================================================
// UPLOAD COMPANY SIGNATURE
// Backend field: signature
// =========================================================

export async function uploadCompanySignature(file) {
    const formData = new FormData();
    formData.append("signature", file);

    const response = await api.post(
        "/company-profile/signature",
        formData
    );

    return response.data;
}

// =========================================================
// DELETE COMPANY PROFILE
// =========================================================

export async function deleteCompanyProfile() {
    const response = await api.delete(
        "/company-profile"
    );

    return response.data;
}
