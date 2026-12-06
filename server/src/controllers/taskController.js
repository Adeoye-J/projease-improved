import { prisma } from "../configs/prisma.js"
import { inngest } from "../inngest/index.js"
import { badRequest, handleError, isValidEnum } from "../utils/http.js"
import { STATUS_LABEL, logActivity, notify, taskLink, userName } from "../utils/activity.js"

const getProjectWithMembers = (id) => prisma.project.findUnique({
    where: { id },
    include: { members: { include: { user: true } } }
})

// Create task
export const createTask = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { projectId, title, description, type, status, priority, assigneeId, due_date } = req.body
        const origin = req.get("origin")

        if (!projectId || !title?.trim()) {
            return badRequest(res, "Project and task title are required")
        }
        if (!assigneeId) {
            return badRequest(res, "An assignee is required")
        }
        const dueDate = due_date ? new Date(due_date) : null
        if (!dueDate || Number.isNaN(dueDate.getTime())) {
            return badRequest(res, "A valid due date is required")
        }
        if (!isValidEnum("TaskType", type) || !isValidEnum("TaskStatus", status) || !isValidEnum("Priority", priority)) {
            return badRequest(res, "Invalid type, status or priority")
        }

        // Check if user has admin role for project
        const project = await getProjectWithMembers(projectId)

        if (!project) {
            return res.status(404).json({ message: "Project not found" })
        } else if (project.team_lead !== userId) {
            return res.status(403).json({ message: "You don't have admin privileges for this project" })
        } else if (!project.members.some((member) => member.user.id === assigneeId)) {
            return res.status(403).json({ message: "Assignee is not a member of the project / workspace" })
        }

        const task = await prisma.task.create({
            data: {
                projectId,
                title: title.trim(),
                description,
                type,
                priority,
                assigneeId,
                status,
                due_date: dueDate,
            },
            include: { assignee: true }
        })

        await logActivity(projectId, userId, "task.created", `created the task "${task.title}"`)
        await notify([assigneeId], { type: "task.assigned", message: `${await userName(userId)} assigned you "${task.title}"`, link: taskLink(projectId, task.id) }, userId)

        // The email is a side effect: a queueing failure must not make a saved task look failed.
        try {
            await inngest.send({
                name: "app/task.assigned",
                data: { taskId: task.id, origin }
            })
        } catch (error) {
            console.error("Could not queue task assignment email:", error)
        }

        res.json({
            task,
            message: "Task created successfully"
        })

    } catch (error) {
        handleError(res, error)
    }
}

// Update task
export const updateTask = async (req, res) => {
    try {
        const { userId } = await req.auth()

        const task = await prisma.task.findUnique({ where: { id: req.params.id } })
        if (!task) {
            return res.status(404).json({ message: "Task not found" })
        }

        // Check if user has admin role for project
        const project = await getProjectWithMembers(task.projectId)

        if (!project) {
            return res.status(404).json({ message: "Project not found" })
        } else if (project.team_lead !== userId) {
            return res.status(403).json({ message: "You don't have admin privileges for this project" })
        }

        // Only these fields are editable (the raw body used to be passed straight to the database).
        const { title, description, type, status, priority, assigneeId, due_date } = req.body

        if (title !== undefined && !String(title).trim()) {
            return badRequest(res, "Task title cannot be empty")
        }
        if (!isValidEnum("TaskType", type) || !isValidEnum("TaskStatus", status) || !isValidEnum("Priority", priority)) {
            return badRequest(res, "Invalid type, status or priority")
        }
        if (assigneeId !== undefined && !project.members.some((member) => member.user.id === assigneeId)) {
            return badRequest(res, "Assignee is not a member of the project")
        }
        let dueDate
        if (due_date !== undefined) {
            dueDate = new Date(due_date)
            if (Number.isNaN(dueDate.getTime())) return badRequest(res, "Invalid due date")
        }

        const updatedTask = await prisma.task.update({
            where: { id: req.params.id },
            data: { title: title?.trim(), description, type, status, priority, assigneeId, due_date: dueDate },
            include: { assignee: true }
        })

        // Activity + notifications describing what actually changed
        const taskTitle = updatedTask.title
        const link = taskLink(task.projectId, task.id)
        if (updatedTask.status !== task.status) {
            await logActivity(task.projectId, userId, "task.status_changed", `moved "${taskTitle}" from ${STATUS_LABEL[task.status]} to ${STATUS_LABEL[updatedTask.status]}`)
            await notify([updatedTask.assigneeId], { type: "task.status_changed", message: `${await userName(userId)} moved "${taskTitle}" to ${STATUS_LABEL[updatedTask.status]}`, link }, userId)
        }
        if (updatedTask.assigneeId !== task.assigneeId) {
            await logActivity(task.projectId, userId, "task.reassigned", `reassigned "${taskTitle}" to ${updatedTask.assignee.name}`)
            await notify([updatedTask.assigneeId], { type: "task.assigned", message: `${await userName(userId)} assigned you "${taskTitle}"`, link }, userId)
        }
        const edited = ["title", "description", "type", "priority"].some((k) => updatedTask[k] !== task[k])
            || new Date(updatedTask.due_date).getTime() !== new Date(task.due_date).getTime()
        if (edited) {
            await logActivity(task.projectId, userId, "task.updated", `edited the task "${taskTitle}"`)
        }

        res.json({
            task: updatedTask,
            message: "Task updated successfully"
        })

    } catch (error) {
        handleError(res, error)
    }
}

// Delete task
export const deleteTask = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { tasksIds } = req.body

        if (!Array.isArray(tasksIds) || tasksIds.length === 0 || tasksIds.some((id) => typeof id !== "string")) {
            return badRequest(res, "Select at least one task to delete")
        }

        const tasks = await prisma.task.findMany({
            where: { id: { in: tasksIds } },
            include: { project: { select: { id: true, team_lead: true } } }
        })

        if (tasks.length === 0) {
            return res.status(404).json({ message: "Task not found" })
        }

        // Every task being deleted must belong to a project this user leads
        // (previously only the first task's project was checked).
        if (tasks.some((task) => task.project.team_lead !== userId)) {
            return res.status(403).json({ message: "You don't have admin privileges for this project" })
        }

        await prisma.task.deleteMany({
            where: { id: { in: tasks.map((task) => task.id) } },
        })

        const perProject = new Map()
        tasks.forEach((t) => perProject.set(t.projectId, [...(perProject.get(t.projectId) ?? []), t.title]))
        for (const [projectId, titles] of perProject) {
            await logActivity(projectId, userId, "task.deleted", titles.length === 1 ? `deleted the task "${titles[0]}"` : `deleted ${titles.length} tasks`)
        }

        res.json({
            message: "Task deleted successfully"
        })

    } catch (error) {
        handleError(res, error)
    }
}
