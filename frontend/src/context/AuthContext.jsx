import {
    createContext,
    useContext,
    useState,
    useCallback,
} from "react";

import api from "../api/axios";

const AuthContext = createContext(null);

function getSavedUser() {
    try {
        const savedUser = localStorage.getItem("user");
        return savedUser ? JSON.parse(savedUser) : null;
    } catch (error) {
        console.error("Gagal membaca user dari localStorage:", error);
        localStorage.removeItem("user");
        return null;
    }
}

function getSavedToken() {
    return localStorage.getItem("token");
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(getSavedUser);
    const [token, setToken] = useState(getSavedToken);
    const loading = false;

    // Dipakai setelah login email/password maupun login Google.
    const login = useCallback((userData, accessToken) => {
        if (!userData || !accessToken) {
            console.error("Login gagal: data user atau access token kosong.");
            return;
        }

        localStorage.setItem("token", accessToken);
        localStorage.setItem("user", JSON.stringify(userData));
        setUser(userData);
        setToken(accessToken);
    }, []);

    const logout = useCallback(async () => {
        try {
            await api.post("/logout");
        } catch (error) {
            // Sesi lokal tetap dibersihkan jika API gagal atau token kedaluwarsa.
            console.warn("Logout API gagal; sesi lokal tetap dihapus.", error);
        } finally {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            setToken(null);
            setUser(null);
        }
    }, []);

    return (
        <AuthContext.Provider value={{ user, token, loading, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth harus digunakan di dalam AuthProvider.");
    }

    return context;
}
