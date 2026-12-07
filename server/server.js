import express from "express"
import "dotenv/config"
import cors from "cors"
import { clerkMiddleware } from '@clerk/express'
import { functions, inngest } from "./src/inngest/index.js"
import { serve } from "inngest/express"
import workspaceRouter from "./src/routes/workspaceRoutes.js"
import { protect } from "./src/middlewares/authMiddleware.js"
import projectRouter from "./src/routes/projectRoutes.js"
import taskRouter from "./src/routes/taskRoutes.js"
import commentRouter from "./src/routes/commentRoutes.js"
import notificationRouter from "./src/routes/notificationRoutes.js"
import billingRouter from "./src/routes/billingRoutes.js"
import { flutterwaveWebhook, getPublicPlans } from "./src/controllers/billingController.js"
import attachmentRouter from "./src/routes/attachmentRoutes.js"

const app = express()

// CLIENT_URL (optional, comma separated) restricts which sites may call the API from a browser.
// When it is not set the server keeps its previous behaviour and allows any origin.
const allowedOrigins = process.env.CLIENT_URL?.split(",").map((o) => o.trim()).filter(Boolean)

app.use(express.json({ limit: "1mb" }))
app.use(cors(allowedOrigins?.length ? { origin: allowedOrigins } : undefined))
app.use(clerkMiddleware())

app.get("/", (req, res) => res.send("Server is live"))

// Set up the "/api/inngest" (recommended) routes with the serve handler
app.use("/api/inngest", serve({ client: inngest, functions }));

// Routes
app.use("/api/workspaces", protect, workspaceRouter)
app.use("/api/projects", protect, projectRouter)
app.use("/api/tasks", protect, taskRouter)
app.use("/api/comments", protect, commentRouter)
app.use("/api/notifications", protect, notificationRouter)
// Public: pricing for the landing page, and the payment provider's webhook (authenticated by its own secret)
app.get("/api/billing/plans", getPublicPlans)
app.post("/api/billing/webhook/flutterwave", flutterwaveWebhook)
app.use("/api/billing", protect, billingRouter)
app.use("/api/attachments", protect, attachmentRouter)

// Unknown routes and malformed requests get JSON responses like the rest of the API
app.use((req, res) => res.status(404).json({ message: "Not found" }))
app.use((error, req, res, next) => { // eslint-disable-line no-unused-vars
    const status = error.status || error.statusCode || 500
    if (status >= 500) console.error(error)
    res.status(status).json({ message: status >= 500 ? "Something went wrong. Please try again." : "Invalid request" })
})

// const PORT = process.env.PORT || 5000 
const PORT = process.env.PORT 

app.listen(PORT, () => console.log(`Server running on port ${PORT}`))
