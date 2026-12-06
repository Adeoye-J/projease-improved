// HTML for task emails. All user-controlled values are escaped before being placed in markup.

const escapeHtml = (value) =>
    String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;")

// Only http(s) origins are used for links; anything else falls back to CLIENT_URL (or no link).
const safeBaseUrl = (origin) => {
    for (const candidate of [origin, process.env.CLIENT_URL]) {
        try {
            const url = new URL(candidate)
            if (url.protocol === "http:" || url.protocol === "https:") return url.origin
        } catch { /* try next */ }
    }
    return null
}

const taskCard = (task) => `
    <div style="border: 1px solid #ddd; padding: 12px 16px; border-radius: 6px; margin-bottom: 30px;">
        <p style="margin: 6px 0;"><strong>Description:</strong> ${escapeHtml(task.description || "No description")}</p>
        <p style="margin: 6px 0;"><strong>Due Date:</strong> ${escapeHtml(new Date(task.due_date).toLocaleDateString("en-GB", { timeZone: "UTC" }))}</p>
    </div>`

const viewTaskButton = (task, origin) => {
    const base = safeBaseUrl(origin)
    if (!base) return ""
    const href = `${base}/taskDetails?projectId=${encodeURIComponent(task.projectId)}&taskId=${encodeURIComponent(task.id)}`
    return `<a href="${href}" style="background-color: #5b3df5; padding: 12px 24px; border-radius: 5px; color: #fff; font-weight: 600; font-size: 16px; text-decoration: none;">View Task</a>`
}

const layout = ({ name, intro, task, origin }) => `
<div style="max-width: 600px; font-family: Arial, sans-serif;">
    <h2>Hi ${escapeHtml(name)}, 👋</h2>
    <p style="font-size: 16px;">${intro}</p>
    <p style="font-size: 18px; font-weight: bold; color: #5b3df5; margin: 8px 0;">${escapeHtml(task.title)}</p>
    ${taskCard(task)}
    ${viewTaskButton(task, origin)}
    <p style="margin-top: 20px; font-size: 14px; color: #6c757d;">Please make sure to review and complete it before the due date.</p>
</div>`

export const taskAssignedEmail = (task, origin) => layout({
    name: task.assignee.name,
    intro: "You've been assigned a new task:",
    task,
    origin,
})

export const taskReminderEmail = (task, origin) => layout({
    name: task.assignee.name,
    intro: `You have a task due in ${escapeHtml(task.project.name)}:`,
    task,
    origin,
})
