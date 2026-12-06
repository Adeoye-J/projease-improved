import { prisma } from "../configs/prisma.js";
import { badRequest, handleError, isValidEnum, isValidProgress, parseOptionalDate } from "../utils/http.js";
import { logActivity, notify, projectLink, userName } from "../utils/activity.js";
import { getEntitlements, planLimitResponse } from "../utils/entitlements.js";

const projectInclude = {
    members: { include: { user: true } },
    tasks: { include: { assignee: true, comments: { include: { user: true } } } },
    owner: true,
}

// Create project
export const createProject = async (req, res) => {
    try {
        const { userId } = await req.auth();
        const { workspaceId, description, name, status, start_date, end_date, team_members, team_lead, progress, priority } = req.body

        if (!workspaceId || !name?.trim()) {
            return badRequest(res, "Workspace and project name are required")
        }
        if (!isValidEnum("ProjectStatus", status) || !isValidEnum("Priority", priority)) {
            return badRequest(res, "Invalid status or priority")
        }
        if (!isValidProgress(progress)) {
            return badRequest(res, "Progress must be a whole number between 0 and 100")
        }
        const startDate = parseOptionalDate(start_date)
        const endDate = parseOptionalDate(end_date)
        if (startDate === false || endDate === false) {
            return badRequest(res, "Invalid date")
        }
        if (startDate && endDate && endDate < startDate) {
            return badRequest(res, "End date cannot be before the start date")
        }
        if (!team_lead) {
            return badRequest(res, "A project lead is required")
        }

        // Check if user has admin role for workspace
        const workspace = await prisma.workspace.findUnique({
            where: { id: workspaceId },
            include: { members: { include: { user: true } } }
        })

        if (!workspace) {
            return res.status(404).json({ message: "Workspace not found" })
        }

        if (!workspace.members.some((member) => member.userId === userId && member.role === "ADMIN")) {
            return res.status(403).json({ message: "You don't have permission to create projects in this workspace" })
        }

        // Plan limit: number of projects in the workspace
        const { limits, planName } = await getEntitlements(workspaceId)
        if (limits.maxProjects !== null && (await prisma.project.count({ where: { workspaceId } })) >= limits.maxProjects) {
            return planLimitResponse(res, `Your ${planName} plan allows ${limits.maxProjects} project${limits.maxProjects === 1 ? "" : "s"}. Upgrade in Billing to add more.`)
        }

        // Project lead is looked up by email and must belong to this workspace
        const leadMember = workspace.members.find((member) => member.user.email === team_lead)
        if (!leadMember) {
            return badRequest(res, "The project lead must be a member of this workspace")
        }

        // Only workspace members can be added to the project. The lead is always a project member.
        const requestedEmails = Array.isArray(team_members) ? team_members : []
        const memberIds = new Set([leadMember.userId])
        workspace.members.forEach((member) => {
            if (requestedEmails.includes(member.user.email)) memberIds.add(member.userId)
        })

        if (limits.maxMembersPerProject !== null && memberIds.size > limits.maxMembersPerProject) {
            return planLimitResponse(res, `Your ${planName} plan allows ${limits.maxMembersPerProject} members per project. Upgrade in Billing to add more.`)
        }

        const project = await prisma.project.create({
            data: {
                workspaceId,
                name: name.trim(),
                description,
                status,
                priority,
                progress,
                team_lead: leadMember.userId,
                start_date: startDate ?? null,
                end_date: endDate ?? null,
                members: { create: [...memberIds].map((id) => ({ userId: id })) },
            },
            include: projectInclude,
        })

        const actorName = leadMember.userId === userId ? leadMember.user.name : workspace.members.find((m) => m.userId === userId)?.user.name
        await logActivity(project.id, userId, "project.created", "created the project")
        await notify([...memberIds], { type: "project.member_added", message: `${actorName || "Someone"} added you to the project "${project.name}"`, link: projectLink(project.id) }, userId)

        res.json({
            project,
            message: "Project created successfully"
        })

    } catch (error) {
        handleError(res, error)
    }
}

// Update project
export const updateProject = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { id, description, name, status, start_date, end_date, progress, priority } = req.body

        if (!id) {
            return badRequest(res, "Project id is required")
        }
        if (name !== undefined && !String(name).trim()) {
            return badRequest(res, "Project name cannot be empty")
        }
        if (!isValidEnum("ProjectStatus", status) || !isValidEnum("Priority", priority)) {
            return badRequest(res, "Invalid status or priority")
        }
        if (!isValidProgress(progress)) {
            return badRequest(res, "Progress must be a whole number between 0 and 100")
        }
        const startDate = parseOptionalDate(start_date)
        const endDate = parseOptionalDate(end_date)
        if (startDate === false || endDate === false) {
            return badRequest(res, "Invalid date")
        }
        if (startDate && endDate && endDate < startDate) {
            return badRequest(res, "End date cannot be before the start date")
        }

        // The workspace is derived from the project itself (never from the request body), so a
        // caller cannot borrow admin rights from another workspace to edit this project.
        const existing = await prisma.project.findUnique({
            where: { id },
            include: { workspace: { include: { members: true } } }
        })

        if (!existing) {
            return res.status(404).json({ message: "Project not found" })
        }

        const isWorkspaceAdmin = existing.workspace.members.some((member) => member.userId === userId && member.role === "ADMIN")
        if (!isWorkspaceAdmin && existing.team_lead !== userId) {
            return res.status(403).json({ message: "You don't have permission to update this project" })
        }

        const project = await prisma.project.update({
            where: { id },
            data: {
                description,
                name: name?.trim(),
                status,
                priority,
                progress,
                start_date: startDate,
                end_date: endDate,
            }
        })

        await logActivity(id, userId, "project.updated",
            status !== undefined && status !== existing.status
                ? `set the project status to ${status.replace("_", " ").toLowerCase()}`
                : "updated the project details")

        res.json({
            project,
            message: "Project updated successfully"
        })

    } catch (error) {
        handleError(res, error)
    }
}

// Add member to project
export const addMember = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { projectId } = req.params
        const { email } = req.body

        if (!email) {
            return badRequest(res, "Email is required")
        }

        // Check if user is project lead
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: {
                members: { include: { user: true } },
                workspace: { include: { members: { include: { user: true } } } }
            }
        })

        if (!project) {
            return res.status(404).json({ message: "Project not found" })
        }

        if (project.team_lead !== userId) {
            return res.status(403).json({ message: "Only project lead can add members" })
        }

        // The person must already belong to the workspace
        const workspaceMember = project.workspace.members.find((member) => member.user.email === email)
        if (!workspaceMember) {
            return res.status(404).json({ message: "User not found in this workspace" })
        }

        // Check if user is already a member
        if (project.members.some((member) => member.userId === workspaceMember.userId)) {
            return badRequest(res, "User is already a member")
        }

        const { limits, planName } = await getEntitlements(project.workspaceId)
        if (limits.maxMembersPerProject !== null && project.members.length >= limits.maxMembersPerProject) {
            return planLimitResponse(res, `Your ${planName} plan allows ${limits.maxMembersPerProject} members per project. Upgrade in Billing to add more.`)
        }

        const member = await prisma.projectMember.create({
            data: {
                userId: workspaceMember.userId,
                projectId
            },
            include: { user: true }
        })

        await logActivity(projectId, userId, "project.member_added", `added ${member.user.name} to the project`)
        await notify([member.userId], { type: "project.member_added", message: `${await userName(userId)} added you to the project "${project.name}"`, link: projectLink(projectId) }, userId)

        res.json({
            member,
            message: "Member added successfully"
        })

    } catch (error) {
        handleError(res, error)
    }
}

// Delete project (workspace admin or the project's lead). Tasks, comments, members and activity go with it.
export const deleteProject = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { projectId } = req.params

        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: { members: true, workspace: { include: { members: true } } }
        })

        if (!project) {
            return res.status(404).json({ message: "Project not found" })
        }

        const isWorkspaceAdmin = project.workspace.members.some((member) => member.userId === userId && member.role === "ADMIN")
        if (!isWorkspaceAdmin && project.team_lead !== userId) {
            return res.status(403).json({ message: "You don't have permission to delete this project" })
        }

        await prisma.project.delete({ where: { id: projectId } })

        await notify(project.members.map((m) => m.userId), { type: "project.deleted", message: `${await userName(userId)} deleted the project "${project.name}"`, link: "/projects" }, userId)

        res.json({ message: "Project deleted successfully" })

    } catch (error) {
        handleError(res, error)
    }
}

// Remove a member from a project (project lead only, like adding one).
// The lead can't be removed, and someone with unfinished tasks must have them reassigned first.
export const removeMember = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { projectId, memberUserId } = req.params

        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: { members: { include: { user: true } }, tasks: true }
        })

        if (!project) {
            return res.status(404).json({ message: "Project not found" })
        }
        if (project.team_lead !== userId) {
            return res.status(403).json({ message: "Only project lead can remove members" })
        }
        if (memberUserId === project.team_lead) {
            return badRequest(res, "The project lead can't be removed from the project")
        }

        const member = project.members.find((m) => m.userId === memberUserId)
        if (!member) {
            return res.status(404).json({ message: "That person is not a member of this project" })
        }

        const openTasks = project.tasks.filter((t) => t.assigneeId === memberUserId && t.status !== "DONE")
        if (openTasks.length > 0) {
            return badRequest(res, `Reassign ${member.user.name}'s ${openTasks.length} unfinished task${openTasks.length === 1 ? "" : "s"} before removing them`)
        }

        await prisma.projectMember.deleteMany({ where: { projectId, userId: memberUserId } })

        await logActivity(projectId, userId, "project.member_removed", `removed ${member.user.name} from the project`)
        await notify([memberUserId], { type: "project.member_removed", message: `${await userName(userId)} removed you from the project "${project.name}"`, link: "/projects" }, userId)

        res.json({ message: "Member removed successfully", userId: memberUserId })

    } catch (error) {
        handleError(res, error)
    }
}
