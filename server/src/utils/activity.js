import { prisma } from "../configs/prisma.js"

// Activity log + in-app notifications are side effects of other actions.
// They must never make the main action fail, so every helper swallows (and logs) its own errors.

export const STATUS_LABEL = { TODO: "To do", IN_PROGRESS: "In progress", DONE: "Done" }

export const taskLink = (projectId, taskId) => `/taskDetails?projectId=${projectId}&taskId=${taskId}`
export const projectLink = (projectId) => `/projectsDetail?id=${projectId}&tab=tasks`

export const logActivity = async (projectId, userId, action, message) => {
    try {
        await prisma.activity.create({ data: { projectId, userId, action, message } })
    } catch (error) {
        console.error("Could not log activity:", error)
    }
}

// Notify several people at once; the person who caused the event is never notified about their own action
export const notify = async (userIds, { type, message, link }, exceptUserId) => {
    const ids = [...new Set(userIds)].filter((id) => id && id !== exceptUserId)
    if (ids.length === 0) return
    try {
        await prisma.notification.createMany({ data: ids.map((userId) => ({ userId, type, message, link })) })
    } catch (error) {
        console.error("Could not create notifications:", error)
    }
}

export const userName = async (userId) => {
    try {
        return (await prisma.user.findUnique({ where: { id: userId } }))?.name || "Someone"
    } catch {
        return "Someone"
    }
}
