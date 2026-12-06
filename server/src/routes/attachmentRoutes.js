import express from "express"
import { deleteAttachment, downloadAttachment } from "../controllers/attachmentController.js"

const attachmentRouter = express.Router()

attachmentRouter.get("/:id/download", downloadAttachment)
attachmentRouter.delete("/:id", deleteAttachment)

export default attachmentRouter
