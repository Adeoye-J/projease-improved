import { prisma } from "../configs/prisma.js"
import { handleError } from "../utils/http.js"

const LIMIT = 50

// Latest activity for a project: visible to project members and workspace admins
export const getProjectActivity = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { projectId } = req.params

        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: { members: true, workspace: { include: { members: true } } }
        })
        if (!project) return res.status(404).json({ message: "Project not found" })

        const isMember = project.members.some((m) => m.userId === userId)
        const isAdmin = project.workspace.members.some((m) => m.userId === userId && m.role === "ADMIN")
        if (!isMember && !isAdmin) return res.status(403).json({ message: "You are not a member of this project" })

        const activities = await prisma.activity.findMany({
            where: { projectId },
            include: { user: true },
            orderBy: { createdAt: "desc" },
            take: LIMIT,
        })

        res.json({ activities })
    } catch (error) {
        handleError(res, error)
    }
}
