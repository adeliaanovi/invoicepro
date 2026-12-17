
import {
    createContext,
    useContext,
    useState,
    useCallback,
    useEffect,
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

    const [loading, setLoading] = useState(
        () => Boolean(getSavedToken())
    );

    // Perbarui data user dan subscription dari backend.
    useEffect(() => {
        let mounted = true;

        async function refreshUser() {
            const savedToken = localStorage.getItem("token");

            if (!savedToken) {
                if (mounted) setLoading(false);
                return;
            }

            try {
                const response = await api.get("/me");
                const userData = response.data?.user;

                if (userData && mounted) {
                    localStorage.setItem(
                        "user",
                        JSON.stringify(userData)
                    );

                    setUser(userData);
                }
            } catch (error) {
                console.error(
                    "Gagal memperbarui data user:",
                    error
                );
            } finally {
                if (mounted) {
                    setLoading(false);
                }
            }
        }

        refreshUser();

        return () => {
            mounted = false;
        };
    }, []);

    // Login email/password maupun Google.
    const login = useCallback((userData, accessToken) => {
        if (!userData || !accessToken) {
            console.error(
                "Login gagal: data user atau access token kosong."
            );
            return;
        }

        localStorage.setItem("token", accessToken);
        localStorage.setItem(
            "user",
            JSON.stringify(userData)
        );

        setUser(userData);
        setToken(accessToken);
        setLoading(false);
    }, []);

    // Logout.
    const logout = useCallback(async () => {
        try {
            await api.post("/logout");
        } catch (error) {
            console.warn(
                "Logout API gagal; sesi lokal tetap dihapus.",
                error
            );
        } finally {
            localStorage.removeItem("token");
            localStorage.removeItem("user");

            setToken(null);
            setUser(null);
            setLoading(false);
        }
    }, []);

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                loading,
                login,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error(
            "useAuth harus digunakan di dalam AuthProvider."
        );
    }

    return context;
}
