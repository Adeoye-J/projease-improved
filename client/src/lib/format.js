// ₦10,000 / $7 (whole numbers, no decimals)
export const formatMoney = (amount, currency) =>
    new Intl.NumberFormat(currency === "NGN" ? "en-NG" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount)

export const formatBytes = (bytes) => {
    if (bytes < 1024) return `${bytes} B`
    const units = ["KB", "MB", "GB", "TB"]
    let value = bytes / 1024, i = 0
    while (value >= 1024 && i < units.length - 1) { value /= 1024; i++ }
    return `${value >= 10 || Number.isInteger(value) ? Math.round(value) : value.toFixed(1)} ${units[i]}`
}

// "2 months free": how many monthly payments the annual price saves
export const annualSaving = (prices, currency) => {
    const monthly = prices?.MONTHLY?.[currency], annual = prices?.ANNUAL?.[currency]
    if (!monthly || !annual) return null
    const saved = monthly * 12 - annual
    return saved > 0 ? { amount: saved, monthsFree: Math.round((saved / monthly) * 10) / 10 } : null
}
