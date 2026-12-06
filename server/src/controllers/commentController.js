import { prisma } from "../configs/prisma.js"
import { badRequest, handleError } from "../utils/http.js"
import { logActivity, notify, taskLink } from "../utils/activity.js"

const MAX_COMMENT_LENGTH = 5000

// Loads a task and checks that the caller is a member of the task's project.
// Returns { error: [status, message] } or { task }.
const getTaskForMember = async (taskId, userId) => {
    if (!taskId) return { error: [400, "Task id is required"] }

    const task = await prisma.task.findUnique({
        where: { id: taskId },
        include: { project: { include: { members: true } } }
    })

    if (!task) return { error: [404, "Task not found"] }
    if (!task.project.members.some((member) => member.userId === userId)) {
        return { error: [403, "You are not member of this project"] }
    }
    return { task }
}

// Add Comment
export const addComment = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { content, taskId } = req.body

        if (typeof content !== "string" || !content.trim()) {
            return badRequest(res, "Comment cannot be empty")
        }
        if (content.length > MAX_COMMENT_LENGTH) {
            return badRequest(res, `Comment cannot be longer than ${MAX_COMMENT_LENGTH} characters`)
        }

        const { error, task } = await getTaskForMember(taskId, userId)
        if (error) return res.status(error[0]).json({ message: error[1] })

        const comment = await prisma.comment.create({
            data: { taskId, content: content.trim(), userId },
            include: { user: true }
        })

        await logActivity(task.projectId, userId, "comment.added", `commented on "${task.title}"`)
        await notify([task.assigneeId, task.project.team_lead], { type: "comment.added", message: `${comment.user.name} commented on "${task.title}"`, link: taskLink(task.projectId, task.id) }, userId)

        res.json({ comment })

    } catch (error) {
        handleError(res, error)
    }
}

// Get comments for task
export const getTaskComments = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { taskId } = req.params

        // Comments used to be readable by any signed-in user who knew a task id.
        const { error } = await getTaskForMember(taskId, userId)
        if (error) return res.status(error[0]).json({ message: error[1] })

        const comments = await prisma.comment.findMany({
            where: { taskId },
            include: { user: true },
            orderBy: { createdAt: "asc" }
        })

        res.json({ comments })

    } catch (error) {
        handleError(res, error)
    }
}
