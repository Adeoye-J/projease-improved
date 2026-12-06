// ═══════════════════════════════════════════════════════════════════════════════════════════════
//  PROJEASE PRICING & PLAN LIMITS: edit this file to change anything about plans.
//  Restart the server after editing. The Billing page and the landing-page pricing section read
//  these values from the API, so there is nowhere else to change.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
//  • `null` means unlimited.
//  • Prices are whole numbers in the currency's main unit (₦ naira / $ dollars), set separately for each
//    currency, so you control both and nothing is auto-converted. Current USD figures assume ≈ ₦1,430/$;
//    revisit them if the exchange rate moves a lot.
//  • Billing itself is switched on with BILLING_ENABLED=true in the server's .env.
//    While it is off, every workspace is unlimited (see utils/entitlements.js).

export const BILLING_CONFIG = {
    // Currencies shown at checkout. A currency must also be enabled on your Flutterwave account.
    currencies: ["NGN", "USD"],
    defaultCurrency: "NGN",

    // How long one payment keeps Pro active
    intervals: {
        MONTHLY: { label: "Monthly", days: 30 },
        ANNUAL: { label: "Annual", days: 365 }, // priced below as 10 months for the price of 12 → "2 months free"
    },

    plans: {
        FREE: {
            name: "Free",
            tagline: "For trying Projease with a small team.",
            limits: {
                maxProjects: 3,            // projects per workspace
                maxMembersPerProject: 5,   // people on one project
                attachments: false,        // file attachments on tasks
                maxFileMB: 0,              // largest single file
                storageGB: 0,              // total attachment storage per workspace
            },
        },
        PRO: {
            name: "Pro",
            tagline: "For teams that run real projects on Projease.",
            limits: {
                maxProjects: null,
                maxMembersPerProject: null,
                attachments: true,
                maxFileMB: 25,
                storageGB: 10,
            },
            prices: {
                MONTHLY: { NGN: 10000, USD: 7 },
                ANNUAL: { NGN: 100000, USD: 70 },
            },
        },
    },

    // Attachments: what may be uploaded. Anything else is refused before it reaches storage.
    attachmentTypes: {
        images: ["image/png", "image/jpeg", "image/gif", "image/webp"],
        documents: [
            "application/pdf", "text/plain", "text/csv",
            "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            "application/zip",
        ],
    },
}
