import { timingSafeEqual } from "node:crypto"

// Minimal Flutterwave v3 client (no SDK). Needs two secrets from the Flutterwave dashboard:
//   FLW_SECRET_KEY   (Settings → API keys)   used to call the API
//   FLW_SECRET_HASH  (Settings → Webhooks)   a value you choose; Flutterwave sends it back in the `verif-hash` header
const BASE = "https://api.flutterwave.com/v3"

export const flutterwaveConfigured = () => Boolean(process.env.FLW_SECRET_KEY && process.env.FLW_SECRET_HASH)

const request = async (path, options = {}) => {
    const response = await fetch(`${BASE}${path}`, {
        ...options,
        headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`, "Content-Type": "application/json", ...options.headers },
    })
    let json = null
    try { json = await response.json() } catch { /* non-JSON error page */ }
    if (!response.ok || json?.status !== "success") {
        const error = new Error(json?.message || `Flutterwave request failed (${response.status})`)
        error.code = "FLW_ERROR"
        throw error
    }
    return json.data
}

// Returns the hosted checkout URL to send the customer to
export const createPaymentLink = async ({ txRef, amount, currency, redirectUrl, customer, title, description, meta }) => {
    const data = await request("/payments", {
        method: "POST",
        body: JSON.stringify({
            tx_ref: txRef, amount, currency, redirect_url: redirectUrl,
            customer: { email: customer.email, name: customer.name || customer.email },
            customizations: { title, description }, meta,
        }),
    })
    return data.link
}

// Ask Flutterwave what really happened to a payment (never trust the browser or the webhook body alone)
export const verifyByReference = (txRef) => request(`/transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRef)}`)

export const isValidWebhookSignature = (header) => {
    const expected = process.env.FLW_SECRET_HASH
    if (!expected || typeof header !== "string") return false
    const a = Buffer.from(header), b = Buffer.from(expected)
    return a.length === b.length && timingSafeEqual(a, b)
}
