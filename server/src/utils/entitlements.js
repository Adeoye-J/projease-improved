import { prisma } from "../configs/prisma.js"
import { billingEnabled, getPlanDefinitions, getUnlimitedLimits } from "../billing/plans.js"

const PAID_STATUSES = ["ACTIVE", "TRIALING"]

export const pickLimits = (p) => ({ maxProjects: p.maxProjects, maxMembersPerProject: p.maxMembersPerProject, attachments: p.attachments, maxFileBytes: p.maxFileBytes, storageBytes: p.storageBytes })

// What a workspace is currently allowed to do.
export const getEntitlements = async (workspaceId) => {
    if (!billingEnabled()) {
        return { enabled: false, plan: "UNLIMITED", planName: "Unlimited", status: null, currentPeriodEnd: null, limits: getUnlimitedLimits() }
    }

    const plans = getPlanDefinitions()
    const subscription = await prisma.subscription.findUnique({ where: { workspaceId } })
    const periodOk = !subscription?.currentPeriodEnd || new Date(subscription.currentPeriodEnd) > new Date()
    const isPro = Boolean(subscription) && subscription.plan === "PRO" && PAID_STATUSES.includes(subscription.status) && periodOk
    const key = isPro ? "PRO" : "FREE"

    return {
        enabled: true,
        plan: key,
        planName: plans[key].name,
        status: subscription?.status ?? null,
        currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
        limits: pickLimits(plans[key]),
    }
}

// 402 Payment Required with a machine-readable code the client can react to
export const planLimitResponse = (res, message) => res.status(402).json({ message, code: "PLAN_LIMIT" })
