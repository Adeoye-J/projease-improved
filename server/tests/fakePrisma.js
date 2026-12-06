// Minimal in-memory stand-in for the Prisma client, covering only what the controllers call.
// It exists so controller logic (permissions, validation, response shapes) can be tested without a database.
import { randomUUID } from "node:crypto"

export const createFakePrisma = () => {
    const db = { user: [], workspace: [], workspaceMember: [], project: [], projectMember: [], task: [], comment: [], activity: [], notification: [], subscription: [], payment: [], attachment: [] }

    const relations = {
        workspace: {
            members: (w) => db.workspaceMember.filter((m) => m.workspaceId === w.id),
            projects: (w) => db.project.filter((p) => p.workspaceId === w.id),
            owner: (w) => db.user.find((u) => u.id === w.ownerId),
        },
        workspaceMember: { user: (m) => db.user.find((u) => u.id === m.userId) },
        project: {
            members: (p) => db.projectMember.filter((m) => m.projectId === p.id),
            tasks: (p) => db.task.filter((t) => t.projectId === p.id),
            owner: (p) => db.user.find((u) => u.id === p.team_lead),
            workspace: (p) => db.workspace.find((w) => w.id === p.workspaceId),
        },
        projectMember: { user: (m) => db.user.find((u) => u.id === m.userId) },
        task: {
            assignee: (t) => db.user.find((u) => u.id === t.assigneeId),
            project: (t) => db.project.find((p) => p.id === t.projectId),
            comments: (t) => db.comment.filter((c) => c.taskId === t.id),
        },
        comment: { user: (c) => db.user.find((u) => u.id === c.userId) },
        activity: { user: (a) => db.user.find((u) => u.id === a.userId) },
        notification: {},
        subscription: {},
        payment: {},
        attachment: { uploader: (a) => db.user.find((u) => u.id === a.uploaderId), project: (a) => db.project.find((p) => p.id === a.projectId), task: (a) => db.task.find((t) => t.id === a.taskId) },
    }

    const hydrate = (model, row, include) => {
        if (!row) return row
        const out = { ...row }
        for (const [key, spec] of Object.entries(include || {})) {
            if (!spec) continue
            const value = relations[model][key](row)
            const childModel = { members: model === "workspace" ? "workspaceMember" : "projectMember", projects: "project", tasks: "task", comments: "comment", uploader: "user", task: "task", owner: "user", workspace: "workspace", user: "user", assignee: "user", project: "project" }[key]
            const nested = typeof spec === "object" ? spec.include : undefined
            out[key] = Array.isArray(value) ? value.map((v) => hydrate(childModel, v, nested)) : hydrate(childModel, value, nested)
        }
        return out
    }

    const strip = (data) => Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined))
    // supports equality, { in: [...] } and relation filters of the form { rel: { some: {...} } }
    const matches = (row, where = {}, modelName) => Object.entries(where).every(([k, v]) => {
        if (v && typeof v === "object" && "some" in v) {
            const childModel = k === "members" ? "workspaceMember" : k
            return relations[modelName][k](row).some((child) => matches(child, v.some, childModel))
        }
        return v && typeof v === "object" && "in" in v ? v.in.includes(row[k]) : row[k] === v
    })

    const model = (name, defaults = () => ({})) => ({
        findUnique: async ({ where, include }) => hydrate(name, db[name].find((r) => matches(r, where, name)), include),
        findMany: async ({ where, include, orderBy, take } = {}) => {
            let rows = db[name].filter((r) => matches(r, where, name))
            if (orderBy?.createdAt) rows = [...rows].sort((a, b) => (a.createdAt - b.createdAt) * (orderBy.createdAt === "asc" ? 1 : -1))
            if (take) rows = rows.slice(0, take)
            return rows.map((r) => hydrate(name, r, include))
        },
        count: async ({ where } = {}) => db[name].filter((r) => matches(r, where, name)).length,
        createMany: async ({ data }) => { data.forEach((d) => db[name].push({ id: randomUUID(), createdAt: new Date(), read: false, ...d })); return { count: data.length } },
        updateMany: async ({ where, data }) => { const rows = db[name].filter((r) => matches(r, where, name)); rows.forEach((r) => Object.assign(r, strip(data))); return { count: rows.length } },
        delete: async ({ where }) => {
            const row = db[name].find((r) => matches(r, where, name))
            if (!row) throw Object.assign(new Error("not found"), { code: "P2025" })
            db[name] = db[name].filter((r) => r !== row)
            if (name === "project") { // mirror the schema's onDelete: Cascade
                const taskIds = db.task.filter((t) => t.projectId === row.id).map((t) => t.id)
                db.comment = db.comment.filter((c) => !taskIds.includes(c.taskId))
                db.task = db.task.filter((t) => t.projectId !== row.id)
                db.projectMember = db.projectMember.filter((m) => m.projectId !== row.id)
                db.activity = db.activity.filter((a) => a.projectId !== row.id)
            }
            return row
        },
        create: async ({ data, include }) => {
            const { members, ...rest } = data
            const row = { id: randomUUID(), createdAt: new Date(Date.now() + db[name].length), updatedAt: new Date(), ...defaults(), ...strip(rest) }
            db[name].push(row)
            if (members?.create) members.create.forEach((m) => db.projectMember.push({ id: randomUUID(), projectId: row.id, ...m }))
            return hydrate(name, row, include)
        },
        update: async ({ where, data, include }) => {
            const row = db[name].find((r) => matches(r, where, name))
            if (!row) throw Object.assign(new Error("not found"), { code: "P2025" })
            Object.assign(row, strip(data))
            return hydrate(name, row, include)
        },
        deleteMany: async ({ where }) => {
            const before = db[name].length
            db[name] = db[name].filter((r) => !matches(r, where, name))
            return { count: before - db[name].length }
        },
    })

    return {
        db,
        user: model("user"),
        workspace: model("workspace"),
        workspaceMember: model("workspaceMember", () => ({ role: "MEMBER", message: "" })),
        project: model("project", () => ({ status: "ACTIVE", priority: "MEDIUM", progress: 0 })),
        projectMember: model("projectMember"),
        task: model("task", () => ({ status: "TODO", type: "TASK", priority: "MEDIUM" })),
        comment: model("comment"),
        activity: model("activity"),
        notification: model("notification", () => ({ read: false })),
        subscription: model("subscription", () => ({ plan: "PRO", status: "ACTIVE" })),
        payment: model("payment", () => ({ status: "PENDING" })),
        attachment: model("attachment"),
    }
}
