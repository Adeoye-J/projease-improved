import { prisma } from "../configs/prisma.js"
import { badRequest, handleError } from "../utils/http.js"

const LIMIT = 30

// The signed-in user's latest notifications and how many are unread
export const getNotifications = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const [notifications, unreadCount] = await Promise.all([
            prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: LIMIT }),
            prisma.notification.count({ where: { userId, read: false } }),
        ])
        res.json({ notifications, unreadCount })
    } catch (error) {
        handleError(res, error)
    }
}

// Mark some (ids) or all notifications as read. Only the caller's own notifications can be touched.
export const markNotificationsRead = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { ids, all } = req.body

        if (all === true) {
            await prisma.notification.updateMany({ where: { userId, read: false }, data: { read: true } })
        } else if (Array.isArray(ids) && ids.length > 0 && ids.every((id) => typeof id === "string")) {
            await prisma.notification.updateMany({ where: { userId, id: { in: ids } }, data: { read: true } })
        } else {
            return badRequest(res, "Provide notification ids or all: true")
        }

        res.json({ message: "Notifications updated" })
    } catch (error) {
        handleError(res, error)
    }
}
