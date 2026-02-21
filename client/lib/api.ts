import { authClient } from "./auth-client";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export const apiFetch = async (endpoint: string, options: RequestInit = {}) => {
    // Get the session to ensure we have the most up-to-date cookies/headers
    const session = await authClient.getSession();
    
    // In Better-Auth, cookies are handled by the browser, but for extra safety 
    // or if we needed to pass specific headers, we'd do it here.
    
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers,
        },
        // Important: include credentials so cookies are sent to the separate Express server
        credentials: "include", 
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({ message: "An error occurred" }));
        throw new Error(error.message || "Request failed");
    }

    return response.json();
};