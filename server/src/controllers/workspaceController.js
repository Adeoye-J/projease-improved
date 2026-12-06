import { prisma } from "../configs/prisma.js"
import { badRequest, handleError } from "../utils/http.js"

// Get all workspaces for user
export const getUserWorkspaces = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const workspaces = await prisma.workspace.findMany({
            where: {
                members: { some: { userId } }
            },
            include: {
                members: { include: { user: true } },
                projects: {
                    include: {
                        tasks: { include: { assignee: true, comments: { include: { user: true } } } },
                        members: { include: { user: true } }
                    }
                },
                owner: true
            }
        });

        res.json({ workspaces })

    } catch (error) {
        handleError(res, error)
    }
}

// Add member to workspace
export const addMember = async (req, res) => {
    try {
        const { userId } = await req.auth();
        const { email, role, workspaceId, message } = req.body;

        if (!email || !workspaceId || !role) {
            return badRequest(res, "Missing required parameters")
        }

        if (!["ADMIN", "MEMBER"].includes(role)) {
            return badRequest(res, "Invalid role")
        }

        // Fetch Workspace
        const workspace = await prisma.workspace.findUnique({
            where: { id: workspaceId },
            include: { members: true }
        })

        if (!workspace) {
            return res.status(404).json({ message: "Workspace not found" })
        }

        // Check creator has admin role
        if (!workspace.members.some((member) => member.userId === userId && member.role === "ADMIN")) {
            return res.status(403).json({ message: "You do not have admin privileges" })
        }

        const user = await prisma.user.findUnique({ where: { email } })

        if (!user) {
            return res.status(404).json({ message: "User not found" })
        }

        // Check if the invited user (not the caller) is already a member
        if (workspace.members.some((member) => member.userId === user.id)) {
            return badRequest(res, "User is already a member")
        }

        const member = await prisma.workspaceMember.create({
            data: {
                userId: user.id,
                workspaceId,
                role,
                message
            }
        })

        res.json({ member, message: "Member added successfully" })

    } catch (error) {
        handleError(res, error)
    }
}
