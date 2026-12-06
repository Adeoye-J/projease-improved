import { BILLING_CONFIG } from "./config.js"

// Plans and limits come from billing/config.js. Billing is OFF unless BILLING_ENABLED=true, in which case
// every workspace is unlimited (so installing this version never caps an existing workspace by surprise).
// FREE_MAX_PROJECTS / FREE_MAX_MEMBERS_PER_PROJECT in .env still override the Free plan's two numeric limits.

const envLimit = (name, fallback) => {
    const value = process.env[name]
    if (value === undefined || value === "") return fallback
    const n = Number(value)
    return Number.isInteger(n) && n >= 0 ? n : fallback
}

export const billingEnabled = () => process.env.BILLING_ENABLED === "true"

const MB = 1024 * 1024
const GB = 1024 * MB

// Config limits in the units the code uses (bytes), with the env overrides applied
const normalise = (key) => {
    const plan = BILLING_CONFIG.plans[key]
    const l = plan.limits
    return {
        name: plan.name,
        tagline: plan.tagline,
        maxProjects: key === "FREE" ? envLimit("FREE_MAX_PROJECTS", l.maxProjects) : l.maxProjects,
        maxMembersPerProject: key === "FREE" ? envLimit("FREE_MAX_MEMBERS_PER_PROJECT", l.maxMembersPerProject) : l.maxMembersPerProject,
        attachments: l.attachments,
        maxFileBytes: l.maxFileMB * MB,
        storageBytes: l.storageGB * GB,
    }
}

export const getPlanDefinitions = () => ({ FREE: normalise("FREE"), PRO: normalise("PRO") })

// When billing is off: no caps on projects/members; attachments allowed, still bounded by Pro's file and storage sizes
export const getUnlimitedLimits = () => {
    const pro = normalise("PRO")
    return { maxProjects: null, maxMembersPerProject: null, attachments: true, maxFileBytes: pro.maxFileBytes, storageBytes: pro.storageBytes }
}

export const getPrices = () => BILLING_CONFIG.plans.PRO.prices
export const getIntervals = () => BILLING_CONFIG.intervals
export const getCurrencies = () => ({ list: BILLING_CONFIG.currencies, default: BILLING_CONFIG.defaultCurrency })
export const getAttachmentTypes = () => [...BILLING_CONFIG.attachmentTypes.images, ...BILLING_CONFIG.attachmentTypes.documents]
export const isImageType = (mime) => BILLING_CONFIG.attachmentTypes.images.includes(mime)

// Plans in display units (MB / GB, no bytes), with prices: what the API sends to the Billing page and the landing page
export const describePlans = () => {
    const defs = getPlanDefinitions()
    const toDisplay = (key) => {
        const d = defs[key]
        return {
            key, name: d.name, tagline: d.tagline,
            limits: { maxProjects: d.maxProjects, maxMembersPerProject: d.maxMembersPerProject, attachments: d.attachments, maxFileMB: d.maxFileBytes / MB, storageGB: d.storageBytes / GB },
            prices: key === "PRO" ? BILLING_CONFIG.plans.PRO.prices : null,
        }
    }
    return [toDisplay("FREE"), toDisplay("PRO")]
}
