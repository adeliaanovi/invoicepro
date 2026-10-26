
import api from "./axios";


async function getSha256(blob) {
    const buffer = await blob.arrayBuffer();
    const hash = await crypto.subtle.digest("SHA-256", buffer);

    return Array.from(new Uint8Array(hash))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
}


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
    // Tes apakah file asli bisa dibaca browser.
    try {
        const bitmap = await createImageBitmap(file);

        console.log("File asli berhasil didekode:", {
            type: file.type,
            size: file.size,
            width: bitmap.width,
            height: bitmap.height,
        });

        bitmap.close();
    } catch (error) {
        console.error("File asli gagal didekode:", error);
    }

    console.log("SHA-256 file asli:", await getSha256(file));

    const formData = new FormData();
    formData.append("signature", file);

    const response = await api.post(
        "/company-profile/signature",
        formData
    );

    return response.data;
}


/**
 * Mengambil gambar tanda tangan dari private Supabase Storage.
 */



export async function getCompanySignatureImage() {
    const response = await api.get(
        "/company-profile/signature/image",
        { responseType: "blob" }
    );

    const blob = response.data;
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    // Perbaiki respons jika ada satu LF sebelum header JPEG.
    if (
        bytes.length >= 4 &&
        bytes[0] === 0x0A &&
        bytes[1] === 0xFF &&
        bytes[2] === 0xD8 &&
        bytes[3] === 0xFF
    ) {
        const cleanedBlob = new Blob(
            [buffer.slice(1)],
            { type: "image/jpeg" }
        );

        return URL.createObjectURL(cleanedBlob);
    }

    return URL.createObjectURL(blob);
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
