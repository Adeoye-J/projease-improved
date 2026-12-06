import { randomUUID } from "node:crypto"
import { prisma } from "../configs/prisma.js"
import { getAttachmentTypes, isImageType } from "../billing/plans.js"
import { createUploadSignature, deleteFile, inspectUpload, signedDownloadUrl, storageConfigured } from "../attachments/storage.js"
import { getEntitlements } from "../utils/entitlements.js"
import { logActivity, notify, taskLink } from "../utils/activity.js"
import { badRequest, handleError } from "../utils/http.js"

const MAX_NAME = 200

const extensionOf = (name) => (name.includes(".") ? name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10) : "")
// Base name only (no directories), safe characters only, no ".." and no leading dots
const safeName = (name) => name.split(/[\\/]/).pop().replace(/[^\w.\-]+/g, "_").replace(/\.{2,}/g, ".").replace(/^[._]+/, "").slice(0, 80) || "file"
const resourceTypeFor = (mime) => (isImageType(mime) ? "image" : "raw")
const fmtMB = (bytes) => `${Math.round((bytes / 1024 / 1024) * 10) / 10} MB`

const refuse = (res, status, message, code) => res.status(status).json({ message, code })

// Task + project members + workspace members, and whether `userId` may work with its attachments
const loadTask = async (taskId, userId) => {
    const task = await prisma.task.findUnique({
        where: { id: taskId },
        include: { project: { include: { members: true, workspace: { include: { members: true } } } } },
    })
    if (!task) return { error: [404, "Task not found"] }
    if (!task.project.members.some((m) => m.userId === userId)) return { error: [403, "You are not a member of this project"] }
    return { task, project: task.project }
}

// Can this workspace upload right now, and why not? (used by the list endpoint and by sign/register)
const uploadPolicy = async (workspaceId) => {
    if (!storageConfigured()) return { allowed: false, code: "STORAGE_NOT_CONFIGURED", message: "File storage isn't set up on this installation yet." }
    const { limits } = await getEntitlements(workspaceId)
    if (!limits.attachments) return { allowed: false, code: "ATTACHMENTS_NOT_IN_PLAN", message: "File attachments are part of the Pro plan. Upgrade in Billing to use them." }
    const used = (await prisma.attachment.findMany({ where: { workspaceId } })).reduce((n, a) => n + a.size, 0)
    return { allowed: true, maxFileBytes: limits.maxFileBytes, storageBytes: limits.storageBytes, usedBytes: used }
}

const policyStatus = (policy) => (policy.code === "STORAGE_NOT_CONFIGURED" ? 501 : 402)

// List a task's attachments + whether the caller can add more
export const listAttachments = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { error, project } = await loadTask(req.params.taskId, userId)
        if (error) return res.status(error[0]).json({ message: error[1] })

        const attachments = await prisma.attachment.findMany({ where: { taskId: req.params.taskId }, include: { uploader: true }, orderBy: { createdAt: "desc" } })
        const policy = await uploadPolicy(project.workspaceId)
        res.json({
            attachments,
            upload: policy.allowed
                ? { allowed: true, maxFileBytes: policy.maxFileBytes, acceptedTypes: getAttachmentTypes() }
                : { allowed: false, code: policy.code, message: policy.message },
        })
    } catch (error) {
        handleError(res, error)
    }
}

// Step 1 of an upload: validate the file the browser WANTS to send and return a one-file signed upload
export const signUpload = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { filename, mimeType, size } = req.body

        const { error, project, task } = await loadTask(req.params.taskId, userId)
        if (error) return res.status(error[0]).json({ message: error[1] })

        if (typeof filename !== "string" || !filename.trim() || filename.length > MAX_NAME) return badRequest(res, "Invalid file name")
        if (!getAttachmentTypes().includes(mimeType)) return badRequest(res, "This type of file isn't allowed")
        if (!Number.isInteger(size) || size <= 0) return badRequest(res, "Invalid file size")

        const policy = await uploadPolicy(project.workspaceId)
        if (!policy.allowed) return refuse(res, policyStatus(policy), policy.message, policy.code)
        if (size > policy.maxFileBytes) return refuse(res, 413, `Files can be up to ${fmtMB(policy.maxFileBytes)}.`, "FILE_TOO_LARGE")
        if (policy.usedBytes + size > policy.storageBytes) return refuse(res, 402, "This workspace has used all of its file storage.", "STORAGE_FULL")

        const resourceType = resourceTypeFor(mimeType)
        const ext = extensionOf(filename)
        const base = safeName(filename).replace(/\.[^.]*$/, "") || "file"
        // images: Cloudinary adds the format itself; raw files keep their extension in the id (so downloads are named properly)
        const publicId = `projease/${project.workspaceId}/${task.id}/${randomUUID()}/${resourceType === "raw" && ext ? `${base}.${ext}` : base}`

        res.json({ ...createUploadSignature({ publicId, resourceType }), resourceType })
    } catch (error) {
        handleError(res, error)
    }
}

// Step 2: the browser finished uploading; confirm with Cloudinary what really arrived, then record it
export const registerAttachment = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { publicId, resourceType, filename, mimeType } = req.body

        const { error, project, task } = await loadTask(req.params.taskId, userId)
        if (error) return res.status(error[0]).json({ message: error[1] })

        if (typeof filename !== "string" || !filename.trim() || filename.length > MAX_NAME) return badRequest(res, "Invalid file name")
        if (!getAttachmentTypes().includes(mimeType) || resourceType !== resourceTypeFor(mimeType)) return badRequest(res, "This type of file isn't allowed")
        // Only ids this server issued for THIS task can be registered (not someone else's files)
        if (typeof publicId !== "string" || !publicId.startsWith(`projease/${project.workspaceId}/${task.id}/`)) return badRequest(res, "Invalid upload reference")

        const policy = await uploadPolicy(project.workspaceId)
        if (!policy.allowed) return refuse(res, policyStatus(policy), policy.message, policy.code)

        if (await prisma.attachment.findUnique({ where: { publicId } })) return res.status(409).json({ message: "That upload was already recorded" })

        const stored = await inspectUpload(publicId, resourceType)
        if (!stored) return badRequest(res, "The file didn't finish uploading. Please try again.")

        // The real size decides, not what the browser claimed
        if (stored.bytes > policy.maxFileBytes || policy.usedBytes + stored.bytes > policy.storageBytes) {
            await deleteFile(publicId, resourceType).catch((e) => console.error("Could not remove rejected upload:", e))
            return stored.bytes > policy.maxFileBytes
                ? refuse(res, 413, `Files can be up to ${fmtMB(policy.maxFileBytes)}.`, "FILE_TOO_LARGE")
                : refuse(res, 402, "This workspace has used all of its file storage.", "STORAGE_FULL")
        }

        const attachment = await prisma.attachment.create({
            data: {
                taskId: task.id, projectId: project.id, workspaceId: project.workspaceId, uploaderId: userId,
                filename: filename.trim(), mimeType, size: stored.bytes, publicId, resourceType, format: stored.format,
            },
            include: { uploader: true },
        })

        await logActivity(project.id, userId, "attachment.added", `attached "${attachment.filename}" to "${task.title}"`)
        await notify([task.assigneeId, project.team_lead], { type: "attachment.added", message: `${attachment.uploader.name} attached "${attachment.filename}" to "${task.title}"`, link: taskLink(project.id, task.id) }, userId)

        res.json({ attachment })
    } catch (error) {
        handleError(res, error)
    }
}

const loadAttachment = async (id, userId) => {
    const attachment = await prisma.attachment.findUnique({
        where: { id },
        include: { project: { include: { members: true, workspace: { include: { members: true } } } } },
    })
    if (!attachment) return { error: [404, "Attachment not found"] }
    if (!attachment.project.members.some((m) => m.userId === userId)) return { error: [403, "You are not a member of this project"] }
    return { attachment, project: attachment.project }
}

// A short-lived signed link, only for project members
export const downloadAttachment = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { error, attachment } = await loadAttachment(req.params.id, userId)
        if (error) return res.status(error[0]).json({ message: error[1] })
        res.json({ url: signedDownloadUrl(attachment), filename: attachment.filename })
    } catch (error) {
        handleError(res, error)
    }
}

// The uploader, the project's lead, or a workspace admin may delete
export const deleteAttachment = async (req, res) => {
    try {
        const { userId } = await req.auth()
        const { error, attachment, project } = await loadAttachment(req.params.id, userId)
        if (error) return res.status(error[0]).json({ message: error[1] })

        const isAdmin = project.workspace.members.some((m) => m.userId === userId && m.role === "ADMIN")
        if (attachment.uploaderId !== userId && project.team_lead !== userId && !isAdmin) {
            return res.status(403).json({ message: "Only the uploader, the project lead or a workspace admin can delete this file" })
        }

        // If storage cleanup fails the record is kept, so nothing is orphaned silently and the user can retry
        await deleteFile(attachment.publicId, attachment.resourceType)
        await prisma.attachment.delete({ where: { id: attachment.id } })
        await logActivity(project.id, userId, "attachment.deleted", `removed the file "${attachment.filename}"`)

        res.json({ message: "File deleted" })
    } catch (error) {
        handleError(res, error)
    }
}
