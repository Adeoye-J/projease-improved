import { randomUUID } from "node:crypto"
import { prisma } from "../configs/prisma.js"
import { notify } from "../utils/activity.js"
import { createPaymentLink, verifyByReference } from "./flutterwave.js"
import { getCurrencies, getIntervals, getPrices } from "./plans.js"

// Prepaid periods: each successful payment extends Pro by one period (30 days monthly / 365 annual).
// There is no automatic renewal; the Billing page offers "Extend".

export class CheckoutError extends Error {
    constructor(message, status = 400) { super(message); this.status = status }
}

export const startCheckout = async ({ workspace, user, interval, currency, origin }) => {
    const intervals = getIntervals()
    if (!intervals[interval]) throw new CheckoutError("Choose monthly or annual billing")
    if (!getCurrencies().list.includes(currency)) throw new CheckoutError("That currency isn't available")
    const amount = getPrices()[interval]?.[currency]
    if (!Number.isInteger(amount) || amount <= 0) throw new CheckoutError("No price is set for that choice")

    const txRef = `prj-${workspace.id.slice(-8)}-${randomUUID()}`
    await prisma.payment.create({ data: { workspaceId: workspace.id, userId: user.id, txRef, interval, currency, amount } })

    const url = await createPaymentLink({
        txRef, amount, currency,
        redirectUrl: `${origin}/billing`,
        customer: { email: user.email, name: user.name },
        title: "Projease Pro",
        description: `${intervals[interval].label} Pro for ${workspace.name}`,
        meta: { workspaceId: workspace.id },
    })
    return { url, txRef }
}

const extendSubscription = async (payment) => {
    const days = getIntervals()[payment.interval].days
    const existing = await prisma.subscription.findUnique({ where: { workspaceId: payment.workspaceId } })
    // Paying early adds to the time left instead of overwriting it
    const stillRunning = existing && existing.status === "ACTIVE" && existing.currentPeriodEnd && new Date(existing.currentPeriodEnd) > new Date()
    const base = stillRunning ? new Date(existing.currentPeriodEnd) : new Date()
    const currentPeriodEnd = new Date(base.getTime() + days * 864e5)
    const data = { plan: "PRO", status: "ACTIVE", provider: "flutterwave", currentPeriodEnd }

    if (existing) await prisma.subscription.update({ where: { workspaceId: payment.workspaceId }, data })
    else await prisma.subscription.create({ data: { workspaceId: payment.workspaceId, ...data } })

    const admins = await prisma.workspaceMember.findMany({ where: { workspaceId: payment.workspaceId, role: "ADMIN" } })
    await notify(admins.map((a) => a.userId), {
        type: "billing.pro_active",
        message: `Projease Pro is active until ${currentPeriodEnd.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`,
        link: "/billing",
    })
}

// Called by BOTH the webhook and the page the customer returns to; safe to call any number of times.
// Returns { status: SUCCESSFUL | PENDING | FAILED | UNKNOWN }.
export const settlePayment = async (txRef) => {
    const payment = await prisma.payment.findUnique({ where: { txRef } })
    if (!payment) return { status: "UNKNOWN" }
    if (payment.status === "SUCCESSFUL") return { status: "SUCCESSFUL", payment }

    const tx = await verifyByReference(txRef)

    if (tx.status === "successful") {
        const matches = tx.tx_ref === txRef && tx.currency === payment.currency && Number(tx.amount) >= payment.amount
        if (!matches) {
            console.error("Payment verification mismatch; not activating Pro", { txRef, expected: [payment.currency, payment.amount], got: [tx.currency, tx.amount] })
            await prisma.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "FAILED" } })
            return { status: "FAILED" }
        }
        // Claim the payment atomically so the webhook and the return page can't both extend the subscription
        const claimed = await prisma.payment.updateMany({
            where: { id: payment.id, status: "PENDING" },
            data: { status: "SUCCESSFUL", paidAt: new Date(), providerTransactionId: String(tx.id) },
        })
        if (claimed.count === 1) await extendSubscription(payment)
        return { status: "SUCCESSFUL", payment }
    }

    if (tx.status === "failed" || tx.status === "cancelled") {
        await prisma.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "FAILED" } })
        return { status: "FAILED" }
    }
    return { status: "PENDING" }
}
