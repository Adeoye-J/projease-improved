import axios from "axios"

// VITE_BASEURL = URL of the Projease server (e.g. http://localhost:5000)
const api = axios.create({
    baseURL: import.meta.env.VITE_BASEURL,
})

// Authenticated requests: pass Clerk's getToken
export const authHeaders = async (getToken) => ({
    headers: { Authorization: `Bearer ${await getToken()}` },
})

// A readable message for toasts / error states, whatever went wrong
export const errorMessage = (error) =>
    error?.response?.data?.message ||
    (error?.code === "ERR_NETWORK" ? "Can't reach the server. Check your connection and try again." : error?.message) ||
    "Something went wrong. Please try again."

export default api
