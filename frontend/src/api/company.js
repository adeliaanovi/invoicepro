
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
// DELETE COMPANY LOGO
// =========================================================

export async function deleteCompanyLogo() {
    const response = await api.delete(
        "/company-profile/logo"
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

    let blob = response.data;
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    // Scan for PNG magic bytes (0x89 0x50 0x4E 0x47) or JPEG magic bytes (0xFF 0xD8 0xFF)
    let offset = -1;
    let mimeType = blob.type || "image/png";

    for (let i = 0; i < Math.min(bytes.length - 4, 256); i++) {
        if (
            bytes[i] === 0x89 &&
            bytes[i + 1] === 0x50 &&
            bytes[i + 2] === 0x4E &&
            bytes[i + 3] === 0x47
        ) {
            offset = i;
            mimeType = "image/png";
            break;
        }
        if (
            bytes[i] === 0xFF &&
            bytes[i + 1] === 0xD8 &&
            bytes[i + 2] === 0xFF
        ) {
            offset = i;
            mimeType = "image/jpeg";
            break;
        }
    }

    if (offset > 0) {
        blob = new Blob([buffer.slice(offset)], { type: mimeType });
    } else if (blob.type !== mimeType) {
        blob = new Blob([blob], { type: mimeType });
    }

    // Convert to a persistent Data URL so it survives tab reloads and can be permanently embedded
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            if (typeof reader.result === "string") {
                resolve(reader.result);
            } else {
                resolve(URL.createObjectURL(blob));
            }
        };
        reader.onerror = () => resolve(URL.createObjectURL(blob));
        reader.readAsDataURL(blob);
    });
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
