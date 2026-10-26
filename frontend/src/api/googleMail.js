import api from "./axios";

export async function getGoogleMailConnectUrl() {
    const response = await api.get("/google-mail/connect");
    return response.data;
}

export async function getGoogleMailStatus() {
    const response = await api.get("/google-mail/status");
    return response.data;
}

export async function disconnectGoogleMail() {
    const response = await api.post("/google-mail/disconnect");
    return response.data;
}
