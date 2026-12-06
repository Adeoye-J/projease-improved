import { prisma } from "../configs/prisma.js"
import { getEntitlements } from "../utils/entitlements.js"
import { billingEnabled, describePlans, getCurrencies, getIntervals } from "../billing/plans.js"
import { flutterwaveConfigured, isValidWebhookSignature } from "../billing/flutterwave.js"
import { CheckoutError, settlePayment, startCheckout } from "../billing/payments.js"
import { storageConfigured } from "../attachments/storage.js"
import { badRequest, handleError } from "../utils/http.js"

const loadWorkspace = (workspaceId) => prisma.workspace.findUnique({ where: { id: workspaceId }, include: { members: { include: { user: true } } } })

const catalogue = () => ({
    enabled: billingEnabled(),
    currencies: getCurrencies().list,
    defaultCurrency: getCurrencies().default,
    intervals: Object.fromEntries(Object.entries(getIntervals()).map(([k, v]) => [k, { label: v.label, days: v.days }])),
    plans: describePlans(),
})

// Public (no sign-in): what the landing page needs to show pricing
export const getPublicPlans = (req, res) => res.json(catalogue())

// Plan, limits, usage for a workspace. Any member may look; only admins can change the plan.
export const getBilling = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const workspace = await loadWorkspace(req.params.workspaceId)
        if (!workspace) return res.status(404).json({ message: "Workspace not found" })

        const member = workspace.members.find((m) => m.userId === userId)
        if (!member) return res.status(403).json({ message: "You are not a member of this workspace" })

        const entitlements = await getEntitlements(workspace.id)
        const [projects, attachments] = await Promise.all([
            prisma.project.count({ where: { workspaceId: workspace.id } }),
            prisma.attachment.findMany({ where: { workspaceId: workspace.id } }),
        ])
        const isAdmin = member.role === "ADMIN"
        const payments = isAdmin
            ? (await prisma.payment.findMany({ where: { workspaceId: workspace.id, status: "SUCCESSFUL" }, orderBy: { createdAt: "desc" }, take: 5 }))
                .map((p) => ({ id: p.id, amount: p.amount, currency: p.currency, interval: p.interval, paidAt: p.paidAt }))
            : []

        res.json({
            ...entitlements,
            ...catalogue(),
            usage: { projects, storageBytes: attachments.reduce((n, a) => n + a.size, 0) },
            canManage: isAdmin,
            providerConfigured: flutterwaveConfigured(),
            storageConfigured: storageConfigured(),
            payments,
        })
    } catch (error) {
        handleError(res, error)
    }
}

// Start a payment. Returns the hosted Flutterwave checkout URL to redirect to.
export const createCheckout = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const workspace = await loadWorkspace(req.params.workspaceId)
        if (!workspace) return res.status(404).json({ message: "Workspace not found" })

        const me = workspace.members.find((m) => m.userId === userId)
        if (!me || me.role !== "ADMIN") return res.status(403).json({ message: "Only workspace admins can change the plan" })
        if (!billingEnabled()) return res.status(409).json({ message: "Billing is not turned on, so there is nothing to buy.", code: "BILLING_DISABLED" })
        if (!flutterwaveConfigured()) return res.status(501).json({ message: "Payments aren't connected yet. Ask the person who runs this installation to finish billing setup.", code: "PROVIDER_NOT_CONFIGURED" })

        const { interval, currency } = req.body
        const { url } = await startCheckout({ workspace, user: me.user, interval, currency, origin: req.get("origin") || process.env.CLIENT_URL?.split(",")[0] || "" })
        res.json({ url })
    } catch (error) {
        if (error instanceof CheckoutError) return res.status(error.status).json({ message: error.message })
        if (error.code === "FLW_ERROR") { console.error(error); return res.status(502).json({ message: "The payment provider couldn't start the checkout. Please try again." }) }
        handleError(res, error)
    }
}

// The customer comes back from Flutterwave: confirm the payment right away instead of waiting for the webhook.
export const verifyPayment = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { txRef } = req.body
        if (typeof txRef !== "string" || !txRef) return badRequest(res, "Missing payment reference")

        const payment = await prisma.payment.findUnique({ where: { txRef } })
        // Same answer for "doesn't exist" and "not yours": don't reveal other workspaces' references
        const workspace = payment && await loadWorkspace(payment.workspaceId)
        if (!payment || payment.workspaceId !== req.params.workspaceId || !workspace?.members.some((m) => m.userId === userId)) {
            return res.status(404).json({ message: "Payment not found" })
        }

        const result = await settlePayment(txRef)
        res.json({ status: result.status })
    } catch (error) {
        if (error.code === "FLW_ERROR") { console.error(error); return res.status(502).json({ message: "Couldn't confirm the payment with the provider yet. It will be applied automatically once it clears." }) }
        handleError(res, error)
    }
}

// Flutterwave → us. Authenticated by the shared secret hash, and every event is re-verified via the API.
export const flutterwaveWebhook = async (req, res) => {
    try {
        if (!isValidWebhookSignature(req.get("verif-hash"))) return res.status(401).json({ message: "Invalid signature" })
        const txRef = req.body?.data?.tx_ref
        if (req.body?.event === "charge.completed" && typeof txRef === "string") await settlePayment(txRef)
        res.status(200).json({ received: true })
    } catch (error) {
        console.error("Webhook processing failed:", error)
        res.status(500).json({ message: "Processing failed" }) // non-200 makes Flutterwave retry
    }
}
