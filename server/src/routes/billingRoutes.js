import express from "express"
import { createCheckout, getBilling, verifyPayment } from "../controllers/billingController.js"

// Mounted behind `protect`. (Public plans and the provider webhook are mounted separately in server.js.)
const billingRouter = express.Router()

billingRouter.get("/:workspaceId", getBilling)
billingRouter.post("/:workspaceId/checkout", createCheckout)
billingRouter.post("/:workspaceId/verify", verifyPayment)

export default billingRouter
