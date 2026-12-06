import express from "express"
import { getNotifications, markNotificationsRead } from "../controllers/notificationController.js"

const notificationRouter = express.Router()

notificationRouter.get("/", getNotifications)
notificationRouter.post("/read", markNotificationsRead)

export default notificationRouter
