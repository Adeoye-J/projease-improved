import { test, mock, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma } from "./fakePrisma.js"

let fake
const sent = []
let inngestShouldFail = false

// namedExports are captured once, so export a stable proxy that always delegates to the current fake
const prismaProxy = new Proxy({}, { get: (_, key) => fake[key] })
mock.module("../src/configs/prisma.js", { namedExports: { prisma: prismaProxy } })
mock.module("../src/inngest/index.js", {
    namedExports: { inngest: { send: async (evt) => { if (inngestShouldFail) throw new Error("queue down"); sent.push(evt) } } },
})

// Cloudinary is mocked at the adapter boundary; behaviour is driven per test through `storage`
const storage = { configured: true, stored: { bytes: 1000, format: "png" }, deleted: [], deleteFails: false }
mock.module("../src/attachments/storage.js", {
    namedExports: {
        storageConfigured: () => storage.configured,
        createUploadSignature: ({ publicId, resourceType }) => ({ uploadUrl: `https://upload.test/${resourceType}`, apiKey: "k", timestamp: 1, type: "authenticated", publicId, signature: "sig" }),
        inspectUpload: async () => storage.stored,
        signedDownloadUrl: ({ publicId }) => `https://download.test/${publicId}?sig=1`,
        deleteFile: async (publicId) => { if (storage.deleteFails) throw new Error("cloudinary down"); storage.deleted.push(publicId) },
    },
})

const projects = await import("../src/controllers/projectController.js")
const tasks = await import("../src/controllers/taskController.js")
const comments = await import("../src/controllers/commentController.js")
const workspaces = await import("../src/controllers/workspaceController.js")
const activity = await import("../src/controllers/activityController.js")
const notifications = await import("../src/controllers/notificationController.js")
const billing = await import("../src/controllers/billingController.js")
const attachments = await import("../src/controllers/attachmentController.js")

const realFetch = globalThis.fetch
// ---- helpers ----
const call = async (handler, { userId, body = {}, params = {}, headers = {} }) => {
    const res = { statusCode: 200, body: undefined, status(c) { this.statusCode = c; return this }, json(b) { this.body = b; return this } }
    const all = { origin: "https://app.example.com", ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])) }
    const req = { auth: () => ({ userId }), body, params, get: (name) => all[name.toLowerCase()] }
    await handler(req, res)
    return res
}

beforeEach(() => {
    for (const k of ["BILLING_ENABLED", "FREE_MAX_PROJECTS", "FREE_MAX_MEMBERS_PER_PROJECT", "FLW_SECRET_KEY", "FLW_SECRET_HASH"]) delete process.env[k]
    Object.assign(storage, { configured: true, stored: { bytes: 1000, format: "png" }, deleted: [], deleteFails: false }); globalThis.fetch = realFetch
    fake = createFakePrisma()
    sent.length = 0
    inngestShouldFail = false
    const { db } = fake
    // users: admin, lead, member, outsider (other workspace), stranger (no workspace)
    for (const [id, name] of [["admin", "Ada"], ["lead", "Lee"], ["member", "Mo"], ["outsider", "Otto"], ["stranger", "Sam"]]) {
        db.user.push({ id, name, email: `${id}@x.com`, image: "" })
    }
    db.workspace.push({ id: "ws1", name: "One", ownerId: "admin" }, { id: "ws2", name: "Two", ownerId: "outsider" })
    db.workspaceMember.push(
        { id: "m1", userId: "admin", workspaceId: "ws1", role: "ADMIN" },
        { id: "m2", userId: "lead", workspaceId: "ws1", role: "MEMBER" },
        { id: "m3", userId: "member", workspaceId: "ws1", role: "MEMBER" },
        { id: "m4", userId: "outsider", workspaceId: "ws2", role: "ADMIN" },
    )
    db.project.push({ id: "p1", name: "Proj", workspaceId: "ws1", team_lead: "lead", status: "ACTIVE", priority: "MEDIUM", progress: 0 })
    db.projectMember.push({ id: "pm1", userId: "lead", projectId: "p1" }, { id: "pm2", userId: "member", projectId: "p1" })
    db.task.push({ id: "t1", projectId: "p1", title: "Task", assigneeId: "member", due_date: new Date("2030-01-01"), status: "TODO", type: "TASK", priority: "MEDIUM" })
})

// ---- projects ----
test("createProject: workspace admin creates a project; lead is always a member; members are de-duplicated", async () => {
    const res = await call(projects.createProject, { userId: "admin", body: { workspaceId: "ws1", name: "  New ", team_lead: "lead@x.com", team_members: ["lead@x.com", "member@x.com", "stranger@x.com"], status: "PLANNING", priority: "HIGH", progress: 0 } })
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.project.name, "New")
    assert.deepEqual(res.body.project.members.map((m) => m.userId).sort(), ["lead", "member"]) // stranger ignored, lead not duplicated
    assert.equal(res.body.project.team_lead, "lead")
})
test("createProject: non-admin is rejected", async () => {
    const res = await call(projects.createProject, { userId: "member", body: { workspaceId: "ws1", name: "X", team_lead: "lead@x.com" } })
    assert.equal(res.statusCode, 403)
})
test("createProject: missing lead / lead outside workspace give 400 (used to crash with a DB error)", async () => {
    assert.equal((await call(projects.createProject, { userId: "admin", body: { workspaceId: "ws1", name: "X" } })).statusCode, 400)
    assert.equal((await call(projects.createProject, { userId: "admin", body: { workspaceId: "ws1", name: "X", team_lead: "stranger@x.com" } })).statusCode, 400)
})
test("createProject: rejects end date before start date and bad enums", async () => {
    const base = { workspaceId: "ws1", name: "X", team_lead: "lead@x.com" }
    assert.equal((await call(projects.createProject, { userId: "admin", body: { ...base, start_date: "2030-02-01", end_date: "2030-01-01" } })).statusCode, 400)
    assert.equal((await call(projects.createProject, { userId: "admin", body: { ...base, status: "NOPE" } })).statusCode, 400)
})

test("updateProject: team lead can update (used to throw ReferenceError for everyone)", async () => {
    const res = await call(projects.updateProject, { userId: "lead", body: { id: "p1", name: "Renamed", progress: 40 } })
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.project.name, "Renamed")
    assert.equal(res.body.project.progress, 40)
})
test("updateProject: workspace admin can update; plain member cannot", async () => {
    assert.equal((await call(projects.updateProject, { userId: "admin", body: { id: "p1", name: "A" } })).statusCode, 200)
    assert.equal((await call(projects.updateProject, { userId: "member", body: { id: "p1", name: "B" } })).statusCode, 403)
})
test("updateProject: cannot borrow admin rights of another workspace via body.workspaceId", async () => {
    const res = await call(projects.updateProject, { userId: "outsider", body: { id: "p1", workspaceId: "ws2", name: "Hijack" } })
    assert.equal(res.statusCode, 403)
    assert.equal(fake.db.project[0].name, "Proj")
})
test("updateProject: cannot move a project to another workspace; omitted dates are kept", async () => {
    fake.db.project[0].start_date = new Date("2030-01-01")
    await call(projects.updateProject, { userId: "admin", body: { id: "p1", workspaceId: "ws2", name: "Same" } })
    assert.equal(fake.db.project[0].workspaceId, "ws1")
    assert.equal(fake.db.project[0].start_date.toISOString().slice(0, 10), "2030-01-01")
})

test("project addMember: only the lead; target must be in workspace; duplicate gives 400 (used to crash)", async () => {
    assert.equal((await call(projects.addMember, { userId: "admin", params: { projectId: "p1" }, body: { email: "admin@x.com" } })).statusCode, 403)
    assert.equal((await call(projects.addMember, { userId: "lead", params: { projectId: "p1" }, body: { email: "stranger@x.com" } })).statusCode, 404)
    assert.equal((await call(projects.addMember, { userId: "lead", params: { projectId: "p1" }, body: { email: "member@x.com" } })).statusCode, 400)
    const ok = await call(projects.addMember, { userId: "lead", params: { projectId: "p1" }, body: { email: "admin@x.com" } })
    assert.equal(ok.statusCode, 200)
    assert.equal(ok.body.member.user.email, "admin@x.com") // user is included so the client can render it immediately
})

// ---- tasks ----
const newTask = { projectId: "p1", title: "Do it", description: "d", type: "BUG", status: "TODO", priority: "HIGH", assigneeId: "member", due_date: "2030-05-05" }

test("createTask: lead creates; `type` is now saved (was silently dropped); email event queued", async () => {
    const res = await call(tasks.createTask, { userId: "lead", body: newTask })
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.task.type, "BUG")
    assert.equal(res.body.task.assignee.id, "member")
    assert.equal(sent.length, 1)
    assert.equal(sent[0].name, "app/task.assigned")
})
test("createTask: still succeeds if the email queue is down", async () => {
    inngestShouldFail = true
    assert.equal((await call(tasks.createTask, { userId: "lead", body: newTask })).statusCode, 200)
})
test("createTask: validation + permissions", async () => {
    assert.equal((await call(tasks.createTask, { userId: "member", body: newTask })).statusCode, 403)
    assert.equal((await call(tasks.createTask, { userId: "lead", body: { ...newTask, assigneeId: "" } })).statusCode, 400)
    assert.equal((await call(tasks.createTask, { userId: "lead", body: { ...newTask, due_date: "" } })).statusCode, 400)
    assert.equal((await call(tasks.createTask, { userId: "lead", body: { ...newTask, assigneeId: "stranger" } })).statusCode, 403)
    assert.equal((await call(tasks.createTask, { userId: "lead", body: { ...newTask, type: "NOPE" } })).statusCode, 400)
})
test("updateTask: only whitelisted fields change (projectId in the body is ignored)", async () => {
    const res = await call(tasks.updateTask, { userId: "lead", params: { id: "t1" }, body: { status: "DONE", projectId: "evil", id: "evil", due_date: "2031-01-01" } })
    assert.equal(res.statusCode, 200)
    assert.equal(fake.db.task[0].status, "DONE")
    assert.equal(fake.db.task[0].projectId, "p1")
    assert.equal(fake.db.task[0].id, "t1")
    assert.ok(fake.db.task[0].due_date instanceof Date)
})
test("updateTask: non-lead rejected; unknown task 404; assignee must be project member", async () => {
    assert.equal((await call(tasks.updateTask, { userId: "member", params: { id: "t1" }, body: { status: "DONE" } })).statusCode, 403)
    assert.equal((await call(tasks.updateTask, { userId: "lead", params: { id: "nope" }, body: {} })).statusCode, 404)
    assert.equal((await call(tasks.updateTask, { userId: "lead", params: { id: "t1" }, body: { assigneeId: "stranger" } })).statusCode, 400)
})
test("deleteTask: lead deletes; mixing in a task from a project they don't lead is refused (used to slip through)", async () => {
    fake.db.project.push({ id: "p2", name: "Other", workspaceId: "ws1", team_lead: "admin" })
    fake.db.task.push({ id: "t2", projectId: "p2", title: "Not yours", assigneeId: "admin", due_date: new Date() })
    const refused = await call(tasks.deleteTask, { userId: "lead", body: { tasksIds: ["t1", "t2"] } })
    assert.equal(refused.statusCode, 403)
    assert.equal(fake.db.task.length, 2)
    const ok = await call(tasks.deleteTask, { userId: "lead", body: { tasksIds: ["t1"] } })
    assert.equal(ok.statusCode, 200)
    assert.equal(fake.db.task.length, 1)
    assert.equal((await call(tasks.deleteTask, { userId: "lead", body: { tasksIds: [] } })).statusCode, 400)
})

// ---- comments ----
test("comments: members can post and read (oldest first); outsiders cannot read or post (read used to be open)", async () => {
    const first = await call(comments.addComment, { userId: "member", body: { taskId: "t1", content: " hello " } })
    assert.equal(first.statusCode, 200)
    assert.equal(first.body.comment.content, "hello")
    await call(comments.addComment, { userId: "lead", body: { taskId: "t1", content: "second" } })
    const list = await call(comments.getTaskComments, { userId: "member", params: { taskId: "t1" } })
    assert.deepEqual(list.body.comments.map((c) => c.content), ["hello", "second"])
    assert.equal((await call(comments.getTaskComments, { userId: "stranger", params: { taskId: "t1" } })).statusCode, 403)
    assert.equal((await call(comments.addComment, { userId: "stranger", body: { taskId: "t1", content: "x" } })).statusCode, 403)
})
test("comments: missing task is 404 (used to crash), empty content is 400", async () => {
    assert.equal((await call(comments.addComment, { userId: "member", body: { taskId: "nope", content: "x" } })).statusCode, 404)
    assert.equal((await call(comments.addComment, { userId: "member", body: { taskId: "t1", content: "   " } })).statusCode, 400)
})

// ---- workspaces ----
test("getUserWorkspaces: returns only the caller's workspaces with nested data", async () => {
    const res = await call(workspaces.getUserWorkspaces, { userId: "member" })
    assert.equal(res.body.workspaces.length, 1)
    assert.equal(res.body.workspaces[0].id, "ws1")
    assert.equal(res.body.workspaces[0].projects[0].tasks[0].assignee.id, "member")
})
test("workspace addMember: admin can add (used to always fail); duplicates, non-admins and bad roles are refused", async () => {
    const ok = await call(workspaces.addMember, { userId: "admin", body: { email: "stranger@x.com", role: "MEMBER", workspaceId: "ws1" } })
    assert.equal(ok.statusCode, 200)
    assert.equal(ok.body.member.userId, "stranger")
    assert.equal((await call(workspaces.addMember, { userId: "admin", body: { email: "member@x.com", role: "MEMBER", workspaceId: "ws1" } })).statusCode, 400)
    assert.equal((await call(workspaces.addMember, { userId: "member", body: { email: "stranger@x.com", role: "MEMBER", workspaceId: "ws1" } })).statusCode, 403)
    assert.equal((await call(workspaces.addMember, { userId: "admin", body: { email: "stranger@x.com", role: "OWNER", workspaceId: "ws1" } })).statusCode, 400)
    assert.equal((await call(workspaces.addMember, { userId: "admin", body: { email: "nobody@x.com", role: "MEMBER", workspaceId: "ws1" } })).statusCode, 404)
})

// ---- delete project / remove member ----
test("deleteProject: workspace admin or lead can delete (cascade); members are notified; others refused", async () => {
    assert.equal((await call(projects.deleteProject, { userId: "member", params: { projectId: "p1" } })).statusCode, 403)
    assert.equal((await call(projects.deleteProject, { userId: "admin", params: { projectId: "nope" } })).statusCode, 404)
    const res = await call(projects.deleteProject, { userId: "lead", params: { projectId: "p1" } })
    assert.equal(res.statusCode, 200)
    assert.equal(fake.db.project.length, 0)
    assert.equal(fake.db.task.length, 0, "tasks go with the project")
    assert.equal(fake.db.projectMember.length, 0)
    assert.deepEqual(fake.db.notification.map((n) => n.userId), ["member"], "other members notified, the actor is not")
})
test("deleteProject: a workspace admin who is not the lead can delete", async () => {
    assert.equal((await call(projects.deleteProject, { userId: "admin", params: { projectId: "p1" } })).statusCode, 200)
})
test("removeMember: lead removes a member without open tasks; cannot remove the lead; open tasks block removal", async () => {
    assert.equal((await call(projects.removeMember, { userId: "member", params: { projectId: "p1", memberUserId: "lead" } })).statusCode, 403)
    assert.equal((await call(projects.removeMember, { userId: "lead", params: { projectId: "p1", memberUserId: "lead" } })).statusCode, 400)
    assert.equal((await call(projects.removeMember, { userId: "lead", params: { projectId: "p1", memberUserId: "stranger" } })).statusCode, 404)
    const blocked = await call(projects.removeMember, { userId: "lead", params: { projectId: "p1", memberUserId: "member" } })
    assert.equal(blocked.statusCode, 400); assert.match(blocked.body.message, /Reassign Mo's 1 unfinished task/)
    fake.db.task[0].status = "DONE"
    const ok = await call(projects.removeMember, { userId: "lead", params: { projectId: "p1", memberUserId: "member" } })
    assert.equal(ok.statusCode, 200)
    assert.deepEqual(fake.db.projectMember.map((m) => m.userId), ["lead"])
    assert.ok(fake.db.activity.some((a) => a.action === "project.member_removed"))
})

// ---- activity log ----
test("activity: task create / status change / reassign / delete are logged with readable messages", async () => {
    await call(tasks.createTask, { userId: "lead", body: newTask })
    await call(tasks.updateTask, { userId: "lead", params: { id: "t1" }, body: { status: "DONE" } })
    await call(tasks.updateTask, { userId: "lead", params: { id: "t1" }, body: { assigneeId: "lead" } })
    await call(tasks.updateTask, { userId: "lead", params: { id: "t1" }, body: { title: "Renamed" } })
    await call(tasks.deleteTask, { userId: "lead", body: { tasksIds: ["t1"] } })
    const msgs = fake.db.activity.map((a) => a.message)
    assert.ok(msgs.includes('created the task "Do it"'))
    assert.ok(msgs.includes('moved "Task" from To do to Done'))
    assert.ok(msgs.includes('reassigned "Task" to Lee'))
    assert.ok(msgs.includes('edited the task "Renamed"'))
    assert.ok(msgs.includes('deleted the task "Renamed"'))
})
test("activity: an update that changes nothing logs nothing", async () => {
    await call(tasks.updateTask, { userId: "lead", params: { id: "t1" }, body: { status: "TODO", title: "Task" } })
    assert.equal(fake.db.activity.length, 0)
})
test("getProjectActivity: members and workspace admins can read it (newest first); outsiders cannot", async () => {
    await call(tasks.createTask, { userId: "lead", body: newTask })
    await call(comments.addComment, { userId: "member", body: { taskId: "t1", content: "hi" } })
    const res = await call(activity.getProjectActivity, { userId: "member", params: { projectId: "p1" } })
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.activities[0].action, "comment.added")
    assert.equal(res.body.activities[0].user.name, "Mo")
    assert.equal((await call(activity.getProjectActivity, { userId: "admin", params: { projectId: "p1" } })).statusCode, 200)
    assert.equal((await call(activity.getProjectActivity, { userId: "outsider", params: { projectId: "p1" } })).statusCode, 403)
    assert.equal((await call(activity.getProjectActivity, { userId: "lead", params: { projectId: "nope" } })).statusCode, 404)
})
test("a failing activity log never breaks the action it records", async () => {
    const original = fake.activity.create
    fake.activity.create = async () => { throw new Error("db hiccup") }
    const res = await call(tasks.createTask, { userId: "lead", body: newTask })
    fake.activity.create = original
    assert.equal(res.statusCode, 200)
})

// ---- notifications ----
test("notifications: assignee is notified of a new task (not the creator); comments notify assignee and lead except the author", async () => {
    await call(tasks.createTask, { userId: "lead", body: newTask })
    assert.deepEqual(fake.db.notification.map((n) => [n.userId, n.type]), [["member", "task.assigned"]])
    assert.match(fake.db.notification[0].message, /Lee assigned you "Do it"/)
    fake.db.notification.length = 0
    await call(comments.addComment, { userId: "member", body: { taskId: "t1", content: "on it" } })
    assert.deepEqual(fake.db.notification.map((n) => n.userId), ["lead"], "author (the assignee) is not notified, the lead is")
})
test("notifications: status change by the lead notifies the assignee; reassignment notifies the new assignee", async () => {
    await call(tasks.updateTask, { userId: "lead", params: { id: "t1" }, body: { status: "IN_PROGRESS" } })
    assert.equal(fake.db.notification[0].userId, "member")
    fake.db.notification.length = 0
    fake.db.projectMember.push({ id: "pm9", userId: "admin", projectId: "p1" })
    await call(tasks.updateTask, { userId: "lead", params: { id: "t1" }, body: { assigneeId: "admin" } })
    assert.deepEqual(fake.db.notification.map((n) => [n.userId, n.type]), [["admin", "task.assigned"]])
})
test("getNotifications + markNotificationsRead: only your own, unread count, ids or all", async () => {
    fake.db.notification.push(
        { id: "n1", userId: "member", type: "x", message: "a", read: false, createdAt: new Date(1) },
        { id: "n2", userId: "member", type: "x", message: "b", read: false, createdAt: new Date(2) },
        { id: "n3", userId: "lead", type: "x", message: "c", read: false, createdAt: new Date(3) })
    const list = await call(notifications.getNotifications, { userId: "member" })
    assert.deepEqual(list.body.notifications.map((n) => n.id), ["n2", "n1"])
    assert.equal(list.body.unreadCount, 2)
    await call(notifications.markNotificationsRead, { userId: "member", body: { ids: ["n1", "n3"] } }) // n3 belongs to someone else
    assert.equal(fake.db.notification.find((n) => n.id === "n1").read, true)
    assert.equal(fake.db.notification.find((n) => n.id === "n3").read, false, "cannot mark another user's notification")
    await call(notifications.markNotificationsRead, { userId: "member", body: { all: true } })
    assert.equal((await call(notifications.getNotifications, { userId: "member" })).body.unreadCount, 0)
    assert.equal((await call(notifications.markNotificationsRead, { userId: "member", body: {} })).statusCode, 400)
})

// ---- billing / plan limits ----
const projectBody = (name) => ({ workspaceId: "ws1", name, team_lead: "lead@x.com" })
const enableBilling = (projectsLimit = 1, membersLimit = 5) => {
    process.env.BILLING_ENABLED = "true"; process.env.FREE_MAX_PROJECTS = String(projectsLimit); process.env.FREE_MAX_MEMBERS_PER_PROJECT = String(membersLimit)
}

test("billing is off by default: no limits, everything unlimited (installing this version caps nothing)", async () => {
    for (const n of ["A", "B", "C", "D", "E"]) assert.equal((await call(projects.createProject, { userId: "admin", body: projectBody(n) })).statusCode, 200)
    const res = await call(billing.getBilling, { userId: "member", params: { workspaceId: "ws1" } })
    assert.equal(res.body.enabled, false); assert.equal(res.body.limits.maxProjects, null)
})
test("billing on, Free plan: project limit is enforced with a 402 + PLAN_LIMIT code", async () => {
    enableBilling(2)                                   // ws1 already has 1 project (p1)
    assert.equal((await call(projects.createProject, { userId: "admin", body: projectBody("Second") })).statusCode, 200)
    const blocked = await call(projects.createProject, { userId: "admin", body: projectBody("Third") })
    assert.equal(blocked.statusCode, 402); assert.equal(blocked.body.code, "PLAN_LIMIT"); assert.match(blocked.body.message, /Free plan allows 2 projects/)
    assert.equal(fake.db.project.length, 2)
})
test("billing on, Free plan: members-per-project limit applies to adding members and to project creation", async () => {
    enableBilling(10, 2)                               // p1 already has 2 members
    const add = await call(projects.addMember, { userId: "lead", params: { projectId: "p1" }, body: { email: "admin@x.com" } })
    assert.equal(add.statusCode, 402); assert.equal(add.body.code, "PLAN_LIMIT")
    const tooMany = await call(projects.createProject, { userId: "admin", body: { ...projectBody("Crowd"), team_members: ["member@x.com", "admin@x.com"] } })
    assert.equal(tooMany.statusCode, 402)
})
test("an active Pro subscription lifts the limits; cancelled or expired falls back to Free", async () => {
    enableBilling(1)
    fake.db.subscription.push({ id: "s1", workspaceId: "ws1", plan: "PRO", status: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 864e5) })
    assert.equal((await call(projects.createProject, { userId: "admin", body: projectBody("Pro one") })).statusCode, 200)
    fake.db.subscription[0].status = "CANCELED"
    assert.equal((await call(projects.createProject, { userId: "admin", body: projectBody("After cancel") })).statusCode, 402)
    Object.assign(fake.db.subscription[0], { status: "ACTIVE", currentPeriodEnd: new Date(Date.now() - 864e5) })
    assert.equal((await call(projects.createProject, { userId: "admin", body: projectBody("After expiry") })).statusCode, 402)
})
test("getBilling: members see plan and usage; outsiders are refused; canManage only for admins", async () => {
    enableBilling(3)
    const asAdmin = await call(billing.getBilling, { userId: "admin", params: { workspaceId: "ws1" } })
    assert.equal(asAdmin.body.plan, "FREE"); assert.equal(asAdmin.body.usage.projects, 1); assert.equal(asAdmin.body.canManage, true); assert.equal(asAdmin.body.limits.maxProjects, 3)
    assert.equal((await call(billing.getBilling, { userId: "member", params: { workspaceId: "ws1" } })).body.canManage, false)
    assert.equal((await call(billing.getBilling, { userId: "outsider", params: { workspaceId: "ws1" } })).statusCode, 403)
    assert.equal((await call(billing.getBilling, { userId: "admin", params: { workspaceId: "nope" } })).statusCode, 404)
})
test("createCheckout: admins only; honest errors when billing is off, already Pro, or no payment provider is connected", async () => {
    const p = { workspaceId: "ws1" }
    assert.equal((await call(billing.createCheckout, { userId: "member", params: p })).statusCode, 403)
    assert.equal((await call(billing.createCheckout, { userId: "admin", params: p })).body.code, "BILLING_DISABLED")
    enableBilling(1)
    const noProvider = await call(billing.createCheckout, { userId: "admin", params: p })
    assert.equal(noProvider.statusCode, 501); assert.equal(noProvider.body.code, "PROVIDER_NOT_CONFIGURED")
    // Paying again while Pro is allowed: it extends the period (see "paying early adds to the time left")
    fake.db.subscription.push({ id: "s1", workspaceId: "ws1", plan: "PRO", status: "ACTIVE" })
    assert.equal((await call(billing.createCheckout, { userId: "admin", params: p })).body.code, "PROVIDER_NOT_CONFIGURED")
})

// ═════════════ Flutterwave payments ═════════════
const flw = { calls: [], verify: null }
const stubFlutterwave = () => {
    flw.calls = []
    globalThis.fetch = async (url, opts = {}) => {
        flw.calls.push({ url: String(url), opts })
        let data
        if (String(url).endsWith("/payments")) data = { link: "https://checkout.flutterwave.test/pay/abc" }
        else if (String(url).includes("verify_by_reference")) data = typeof flw.verify === "function" ? flw.verify(new URL(url).searchParams.get("tx_ref")) : flw.verify
        return { ok: true, status: 200, json: async () => ({ status: "success", data }) }
    }
}
const enablePayments = () => { enableBilling(1); process.env.FLW_SECRET_KEY = "FLWSECK_TEST-x"; process.env.FLW_SECRET_HASH = "hash-123"; stubFlutterwave() }
const checkout = (body = { interval: "MONTHLY", currency: "NGN" }, userId = "admin") => call(billing.createCheckout, { userId, params: { workspaceId: "ws1" }, body })
const paidTx = (txRef, over = {}) => ({ id: 7001, tx_ref: txRef, status: "successful", currency: "NGN", amount: 10000, ...over })
const daysFromNow = (d) => (new Date(d).getTime() - Date.now()) / 864e5

test("public plans: anyone can read prices in both currencies, with the billing on/off flag", async () => {
    const res = await call(billing.getPublicPlans, {})
    assert.equal(res.body.enabled, false)
    const pro = res.body.plans.find((p) => p.key === "PRO")
    assert.deepEqual(pro.prices, { MONTHLY: { NGN: 10000, USD: 7 }, ANNUAL: { NGN: 100000, USD: 70 } })
    assert.deepEqual(res.body.currencies, ["NGN", "USD"])
    assert.equal(res.body.plans[0].limits.attachments, false); assert.equal(pro.limits.attachments, true)
})

test("checkout: starts a Flutterwave payment for the configured price, records a PENDING payment, uses the secret key", async () => {
    enablePayments()
    const res = await checkout({ interval: "ANNUAL", currency: "USD" })
    assert.equal(res.statusCode, 200); assert.equal(res.body.url, "https://checkout.flutterwave.test/pay/abc")
    const sent = JSON.parse(flw.calls[0].opts.body)
    assert.equal(sent.amount, 70); assert.equal(sent.currency, "USD"); assert.equal(sent.customer.email, "admin@x.com")
    assert.equal(flw.calls[0].opts.headers.Authorization, "Bearer FLWSECK_TEST-x")
    assert.equal(fake.db.payment[0].status, "PENDING"); assert.equal(fake.db.payment[0].txRef, sent.tx_ref)
})
test("checkout: refuses bad interval/currency, non-admins, and says plainly when Flutterwave isn't configured", async () => {
    enableBilling(1)
    assert.equal((await checkout()).body.code, "PROVIDER_NOT_CONFIGURED")
    enablePayments()
    assert.equal((await checkout({ interval: "WEEKLY", currency: "NGN" })).statusCode, 400)
    assert.equal((await checkout({ interval: "MONTHLY", currency: "EUR" })).statusCode, 400)
    assert.equal((await checkout(undefined, "member")).statusCode, 403)
    assert.equal(fake.db.payment.length, 0, "no payment rows for refused requests")
})

test("verify: a confirmed payment activates Pro for 30 days and lifts the limits; admins are notified", async () => {
    enablePayments()
    const { txRef } = fake.db.payment[0] ?? (await checkout(), fake.db.payment[0])
    flw.verify = paidTx(txRef)
    const res = await call(billing.verifyPayment, { userId: "admin", params: { workspaceId: "ws1" }, body: { txRef } })
    assert.equal(res.body.status, "SUCCESSFUL")
    const sub = fake.db.subscription[0]
    assert.equal(sub.plan, "PRO"); assert.equal(sub.status, "ACTIVE")
    assert.ok(Math.abs(daysFromNow(sub.currentPeriodEnd) - 30) < 0.01)
    assert.equal(fake.db.payment[0].status, "SUCCESSFUL"); assert.equal(fake.db.payment[0].providerTransactionId, "7001")
    assert.equal((await call(projects.createProject, { userId: "admin", body: projectBody("Beyond the free limit") })).statusCode, 200)
    assert.ok(fake.db.notification.some((n) => n.userId === "admin" && n.type === "billing.pro_active"))
})
test("verify is idempotent: replays and the webhook can't extend the subscription twice (even concurrently)", async () => {
    enablePayments(); await checkout()
    const { txRef } = fake.db.payment[0]; flw.verify = paidTx(txRef)
    await Promise.all([1, 2, 3].map(() => call(billing.verifyPayment, { userId: "admin", params: { workspaceId: "ws1" }, body: { txRef } })))
    await call(billing.flutterwaveWebhook, { userId: null, body: { event: "charge.completed", data: { tx_ref: txRef } }, headers: { "verif-hash": "hash-123" } })
    assert.equal(fake.db.subscription.length, 1)
    assert.ok(Math.abs(daysFromNow(fake.db.subscription[0].currentPeriodEnd) - 30) < 0.01, "extended exactly once")
})
test("paying early adds to the time left; annual extends by 365 days", async () => {
    enablePayments()
    fake.db.subscription.push({ id: "s1", workspaceId: "ws1", plan: "PRO", status: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 10 * 864e5) })
    await checkout({ interval: "ANNUAL", currency: "NGN" })
    const { txRef } = fake.db.payment[0]; flw.verify = paidTx(txRef, { amount: 100000 })
    await call(billing.verifyPayment, { userId: "admin", params: { workspaceId: "ws1" }, body: { txRef } })
    assert.ok(Math.abs(daysFromNow(fake.db.subscription[0].currentPeriodEnd) - 375) < 0.01)
})
test("verify refuses to activate Pro when the provider reports a different amount or currency", async () => {
    enablePayments(); await checkout()
    const { txRef } = fake.db.payment[0]
    flw.verify = paidTx(txRef, { amount: 100 })
    assert.equal((await call(billing.verifyPayment, { userId: "admin", params: { workspaceId: "ws1" }, body: { txRef } })).body.status, "FAILED")
    assert.equal(fake.db.subscription.length, 0); assert.equal(fake.db.payment[0].status, "FAILED")
})
test("verify: failed and still-pending payments change nothing", async () => {
    enablePayments(); await checkout(); const { txRef } = fake.db.payment[0]
    flw.verify = paidTx(txRef, { status: "pending" })
    assert.equal((await call(billing.verifyPayment, { userId: "admin", params: { workspaceId: "ws1" }, body: { txRef } })).body.status, "PENDING")
    assert.equal(fake.db.payment[0].status, "PENDING")
    flw.verify = paidTx(txRef, { status: "failed" })
    assert.equal((await call(billing.verifyPayment, { userId: "admin", params: { workspaceId: "ws1" }, body: { txRef } })).body.status, "FAILED")
    assert.equal(fake.db.subscription.length, 0)
})
test("verify: only members of that workspace can check a payment; unknown references look the same", async () => {
    enablePayments(); await checkout(); const { txRef } = fake.db.payment[0]; flw.verify = paidTx(txRef)
    assert.equal((await call(billing.verifyPayment, { userId: "outsider", params: { workspaceId: "ws1" }, body: { txRef } })).statusCode, 404)
    assert.equal((await call(billing.verifyPayment, { userId: "outsider", params: { workspaceId: "ws2" }, body: { txRef } })).statusCode, 404, "a reference can't be replayed through another workspace")
    assert.equal((await call(billing.verifyPayment, { userId: "admin", params: { workspaceId: "ws1" }, body: { txRef: "nope" } })).statusCode, 404)
    assert.equal(fake.db.subscription.length, 0)
})
test("webhook: wrong or missing signature is rejected and nothing is activated; right signature is accepted", async () => {
    enablePayments(); await checkout(); const { txRef } = fake.db.payment[0]; flw.verify = paidTx(txRef)
    const event = { event: "charge.completed", data: { tx_ref: txRef } }
    assert.equal((await call(billing.flutterwaveWebhook, { userId: null, body: event, headers: { "verif-hash": "wrong" } })).statusCode, 401)
    assert.equal((await call(billing.flutterwaveWebhook, { userId: null, body: event, headers: {} })).statusCode, 401)
    assert.equal(fake.db.subscription.length, 0)
    assert.equal((await call(billing.flutterwaveWebhook, { userId: null, body: event, headers: { "verif-hash": "hash-123" } })).statusCode, 200)
    assert.equal(fake.db.subscription[0].plan, "PRO")
    assert.equal((await call(billing.flutterwaveWebhook, { userId: null, body: { event: "charge.completed", data: { tx_ref: "unknown" } }, headers: { "verif-hash": "hash-123" } })).statusCode, 200)
})
test("webhook: a forged 'successful' body does nothing unless Flutterwave's own API agrees", async () => {
    enablePayments(); await checkout(); const { txRef } = fake.db.payment[0]
    flw.verify = paidTx(txRef, { status: "failed" })
    await call(billing.flutterwaveWebhook, { userId: null, body: { event: "charge.completed", data: { tx_ref: txRef, status: "successful", amount: 10000 } }, headers: { "verif-hash": "hash-123" } })
    assert.equal(fake.db.subscription.length, 0)
})
test("an expired Pro period falls back to Free limits", async () => {
    enablePayments()
    fake.db.subscription.push({ id: "s1", workspaceId: "ws1", plan: "PRO", status: "ACTIVE", currentPeriodEnd: new Date(Date.now() - 864e5) })
    assert.equal((await call(projects.createProject, { userId: "admin", body: projectBody("Over the limit") })).statusCode, 402)
})

// ═════════════ Attachments ═════════════
const billingOnPro = () => { enableBilling(10); fake.db.subscription.push({ id: "s1", workspaceId: "ws1", plan: "PRO", status: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 864e5) }) }
const sign = (body, userId = "member") => call(attachments.signUpload, { userId, params: { taskId: "t1" }, body: { filename: "spec.pdf", mimeType: "application/pdf", size: 5000, ...body } })
const register = (body = {}, userId = "member") => call(attachments.registerAttachment, { userId, params: { taskId: "t1" }, body: { publicId: "projease/ws1/t1/abc/spec.pdf", resourceType: "raw", filename: "spec.pdf", mimeType: "application/pdf", ...body } })

test("attachments are a Pro feature: Free is told so; Pro and billing-off workspaces can upload", async () => {
    enableBilling(10)
    const free = await call(attachments.listAttachments, { userId: "member", params: { taskId: "t1" } })
    assert.equal(free.body.upload.allowed, false); assert.equal(free.body.upload.code, "ATTACHMENTS_NOT_IN_PLAN")
    assert.equal((await sign()).statusCode, 402)
    fake.db.subscription.push({ id: "s1", workspaceId: "ws1", plan: "PRO", status: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 864e5) })
    assert.equal((await call(attachments.listAttachments, { userId: "member", params: { taskId: "t1" } })).body.upload.allowed, true)
    fake.db.subscription.length = 0; delete process.env.BILLING_ENABLED
    assert.equal((await sign()).statusCode, 200)
})
test("attachments: storage not configured is reported honestly (501), not as a plan problem", async () => {
    billingOnPro(); storage.configured = false
    assert.equal((await sign()).statusCode, 501)
    assert.equal((await call(attachments.listAttachments, { userId: "member", params: { taskId: "t1" } })).body.upload.code, "STORAGE_NOT_CONFIGURED")
})
test("sign: only project members; validates name, type, size; enforces file size and storage quota", async () => {
    billingOnPro()
    assert.equal((await sign({}, "stranger")).statusCode, 403)
    assert.equal((await sign({ filename: "" })).statusCode, 400)
    assert.equal((await sign({ mimeType: "application/x-msdownload" })).statusCode, 400)
    assert.equal((await sign({ size: 0 })).statusCode, 400); assert.equal((await sign({ size: 1.5 })).statusCode, 400)
    const big = await sign({ size: 26 * 1024 * 1024 }); assert.equal(big.statusCode, 413); assert.equal(big.body.code, "FILE_TOO_LARGE")
    fake.db.attachment.push({ id: "a0", taskId: "t1", projectId: "p1", workspaceId: "ws1", uploaderId: "lead", filename: "huge.zip", size: 10 * 1024 ** 3 - 100, publicId: "x" })
    const full = await sign({ size: 5000 }); assert.equal(full.statusCode, 402); assert.equal(full.body.code, "STORAGE_FULL")
})
test("sign: the server picks the storage path (workspace/task scoped, unguessable) and the resource type", async () => {
    billingOnPro()
    const pdf = (await sign()).body
    assert.match(pdf.publicId, /^projease\/ws1\/t1\/[0-9a-f-]{36}\/spec\.pdf$/); assert.equal(pdf.resourceType, "raw"); assert.equal(pdf.type, "authenticated")
    const png = (await sign({ filename: "../../shot one.PNG", mimeType: "image/png" })).body
    assert.match(png.publicId, /^projease\/ws1\/t1\/[0-9a-f-]{36}\/shot_one$/); assert.equal(png.resourceType, "image"); assert.ok(!png.publicId.includes(".."))
})
test("register: records the size Cloudinary measured (not the browser's), logs activity, notifies the lead/assignee", async () => {
    billingOnPro(); storage.stored = { bytes: 4321, format: "pdf" }
    const res = await register({ size: 1 })
    assert.equal(res.statusCode, 200); assert.equal(res.body.attachment.size, 4321); assert.equal(res.body.attachment.uploader.name, "Mo")
    assert.ok(fake.db.activity.some((a) => a.message === 'attached "spec.pdf" to "Task"'))
    assert.deepEqual(fake.db.notification.map((n) => n.userId), ["lead"], "the uploader is also the assignee here, so only the lead hears about it")
})
test("register: rejects other tasks'/workspaces' files, wrong type pairing, missing uploads and duplicates", async () => {
    billingOnPro()
    assert.equal((await register({ publicId: "projease/ws2/t1/abc/spec.pdf" })).statusCode, 400, "another workspace's path")
    assert.equal((await register({ publicId: "projease/ws1/t999/abc/spec.pdf" })).statusCode, 400, "another task's path")
    assert.equal((await register({ resourceType: "image" })).statusCode, 400, "pdf can't be registered as an image")
    assert.equal((await register({ mimeType: "application/x-msdownload" })).statusCode, 400)
    storage.stored = null; assert.equal((await register()).statusCode, 400)
    storage.stored = { bytes: 10, format: null }; assert.equal((await register()).statusCode, 200)
    assert.equal((await register()).statusCode, 409)
    assert.equal((await register({}, "stranger")).statusCode, 403)
})
test("register: an upload that is bigger than allowed is deleted from storage and refused (can't cheat the signed size)", async () => {
    billingOnPro(); storage.stored = { bytes: 30 * 1024 * 1024, format: "pdf" }
    const res = await register(); assert.equal(res.statusCode, 413)
    assert.deepEqual(storage.deleted, ["projease/ws1/t1/abc/spec.pdf"]); assert.equal(fake.db.attachment.length, 0)
})
test("download: short-lived signed link for project members only", async () => {
    billingOnPro(); await register()
    const id = fake.db.attachment[0].id
    const ok = await call(attachments.downloadAttachment, { userId: "lead", params: { id } })
    assert.equal(ok.statusCode, 200); assert.match(ok.body.url, /^https:\/\/download\.test\//); assert.equal(ok.body.filename, "spec.pdf")
    assert.equal((await call(attachments.downloadAttachment, { userId: "stranger", params: { id } })).statusCode, 403)
    assert.equal((await call(attachments.downloadAttachment, { userId: "admin", params: { id } })).statusCode, 403, "even a workspace admin must be on the project")
    assert.equal((await call(attachments.downloadAttachment, { userId: "lead", params: { id: "nope" } })).statusCode, 404)
})
test("delete: uploader, project lead or workspace admin; others refused; a failed storage delete keeps the record", async () => {
    billingOnPro(); fake.db.projectMember.push({ id: "pmx", userId: "admin", projectId: "p1" })
    fake.db.user.push({ id: "other", name: "Olu", email: "other@x.com" }); fake.db.projectMember.push({ id: "pmy", userId: "other", projectId: "p1" })
    for (const who of ["member", "lead", "admin"]) {
        await register({ publicId: `projease/ws1/t1/${who}/spec.pdf` }); const a = fake.db.attachment.at(-1)
        assert.equal((await call(attachments.deleteAttachment, { userId: "other", params: { id: a.id } })).statusCode, 403)
        storage.deleteFails = true
        assert.equal((await call(attachments.deleteAttachment, { userId: who === "member" ? "member" : who, params: { id: a.id } })).statusCode, 500)
        assert.ok(fake.db.attachment.some((x) => x.id === a.id), "record kept when storage deletion fails")
        storage.deleteFails = false
        assert.equal((await call(attachments.deleteAttachment, { userId: who, params: { id: a.id } })).statusCode, 200)
        assert.ok(!fake.db.attachment.some((x) => x.id === a.id))
    }
    assert.ok(fake.db.activity.some((a) => a.action === "attachment.deleted"))
})
