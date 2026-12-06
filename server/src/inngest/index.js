import { Inngest } from "inngest";
import { prisma } from "../configs/prisma.js";
import sendEmail from "../configs/nodemailer.js";
import { taskAssignedEmail, taskReminderEmail } from "./emailTemplates.js";

// Create a client to send and receive events
export const inngest = new Inngest({ id: "projease" });

// Your new function:
const helloWorld = inngest.createFunction(
  { id: "hello-world", triggers: [{ event: "test/hello.world" }] },
  async ({ event, step }) => {
    await step.sleep("wait-a-moment", "1s");
    return { message: `Hello ${event.data.email}!` };
  },
);

// Clerk sends first/last name as nullable fields; build a clean display name from what exists
const fullName = (data) => [data?.first_name, data?.last_name].filter(Boolean).join(" ") || data?.username || "User"

// Prefer the user's primary email address, falling back to the first one
const primaryEmail = (data) =>
    data?.email_addresses?.find((e) => e.id === data.primary_email_address_id)?.email_address
    ?? data?.email_addresses?.[0]?.email_address

// Ingest Function to save user data to a dataabase
const syncUserCreation = inngest.createFunction(
    { id: "sync-user-from-clerk", triggers: [{ event: "clerk/user.created" }] },
    async ({ event }) => {
        const {data} = event
        await prisma.user.create({
            data: {
                id: data.id,
                email: primaryEmail(data),
                name: fullName(data),
                image: data?.image_url,
            }
        })
    }
)

// Ingest Function to delete user from database
const syncUserDeletion = inngest.createFunction(
    { id: "delete-user-with-clerk", triggers: [{ event: "clerk/user.deleted" }] },
    async ({event}) => {
        const {data} = event
        await prisma.user.delete({
            where: {
                id: data.id,
            }
        })
    }
)

// Ingest Function to update user data in dataabase
const syncUserUpdation = inngest.createFunction(
    { id: "update-user-from-clerk", triggers: [{ event: "clerk/user.updated" }] },
    async ({event}) => {
        const {data} = event
        await prisma.user.update({
            where: {
                id: data.id
            },
            data: {
                email: primaryEmail(data),
                name: fullName(data),
                image: data?.image_url,
            }
        })
    }
)

// Inngest Function to save workspace data to a database
const syncWorkspaceCreation = inngest.createFunction(
    { id: "sync-workspace-from-clerk", triggers: [{ event: "clerk/organization.created" }] },
    async ({ event }) => {
        const {data} = event;
        await prisma.workspace.create({
            data: {
                id: data.id,
                name: data.name,
                slug: data.slug,
                ownerId: data.created_by,
                image_url: data.image_url,
            }
        })

        // Add creator as ADMIN member
        await prisma.workspaceMember.create({
            data: {
                userId: data.created_by,
                workspaceId: data.id,
                role: "ADMIN"
            }
        })
    }
)

// Inngest Function to update workspace data in database
const syncWorkspaceUpdation = inngest.createFunction(
    { id: "update-workspace-from-clerk", triggers: [{ event: "clerk/organization.updated" }] },
    async ({ event }) => {
        const { data } = event;
        await prisma.workspace.update({
            where: {
                id: data.id
            },
            data: {
                name: data.name,
                slug: data.slug,
                image_url: data.image_url,
            }
        })
    }
)

// Inngest Function to delete workspace from database
const syncWorkspaceDeletion = inngest.createFunction(
    { id: "delete-workspace-with-clerk", triggers: [{ event: "clerk/organization.deleted" }] },
    async ({ event }) => {
        const { data } = event;
        await prisma.workspace.delete({
            where: {
                id: data.id
            }
        })
    }
)

// Inngest Function to save workspace member data to a database
const syncWorkspaceMemberCreation = inngest.createFunction(
    { id: "sync-workspace-member-from-clerk", triggers: [{ event: "clerk/organizationInvitation.accepted" }] },
    async ({ event }) => {
        const { data } = event;
        await prisma.workspaceMember.create({
            data: {
                userId: data.user_id,
                workspaceId: data.organization_id,
                role: String(data.role_name).toUpperCase(),
            }
        })
    }
)

// Inngest Function to email the assignee when a task is created, and remind them on the due date
// if it still isn't done.
// Everything with a side effect lives inside step.run: Inngest re-executes the function body from
// the top after each step, so code outside a step would run again (and re-send the email) every time.
const sendTaskAssignmentEmail = inngest.createFunction(
    { id: "send-task-assignment-mail", triggers: [{ event: "app/task.assigned" }] },
    async ({ event, step }) => {
        const { taskId, origin } = event.data

        const loadTask = () => prisma.task.findUnique({
            where: { id: taskId },
            include: { assignee: true, project: true }
        })

        const task = await step.run("load-task", async () => {
            const found = await loadTask()
            return found ? JSON.parse(JSON.stringify(found)) : null
        })
        if (!task) return { skipped: "task no longer exists" }

        await step.run("send-assignment-mail", () =>
            sendEmail({
                to: task.assignee.email,
                subject: `New Task Assignment in ${task.project.name}`,
                body: taskAssignedEmail(task, origin),
            }).then(() => ({ sent: true }))
        )

        // Decided inside a step so the answer is memoized: "today" changes while we sleep, and the
        // function body is replayed from the top when it wakes up.
        // Due dates are stored as UTC midnight, so calendar days are compared in UTC.
        const needsReminder = await step.run("check-due-date", async () =>
            new Date(task.due_date).toISOString().slice(0, 10) > new Date().toISOString().slice(0, 10)
        )
        if (!needsReminder) return { reminder: "not needed" }

        await step.sleepUntil("wait-for-the-due-date", new Date(task.due_date))

        await step.run("remind-if-not-done", async () => {
            const latest = await loadTask()
            if (!latest || latest.status === "DONE") return { sent: false }

            await sendEmail({
                to: latest.assignee.email,
                subject: `Reminder for ${latest.project.name}`,
                body: taskReminderEmail(latest, origin),
            })
            return { sent: true }
        })
    }
)


export const functions = [
    helloWorld,
    syncUserCreation,
    syncUserDeletion,
    syncUserUpdation,
    syncWorkspaceCreation,
    syncWorkspaceUpdation,
    syncWorkspaceDeletion,
    syncWorkspaceMemberCreation,
    sendTaskAssignmentEmail
];