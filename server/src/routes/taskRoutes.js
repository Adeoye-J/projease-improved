import { listAttachments, registerAttachment, signUpload } from "../controllers/attachmentController.js"
import express from "express"
import { createTask, deleteTask, updateTask } from "../controllers/taskController.js"

const taskRouter = express.Router()

taskRouter.post("/", createTask)
taskRouter.put("/:id", updateTask)
taskRouter.delete("/delete", deleteTask)

taskRouter.get("/:taskId/attachments", listAttachments)
taskRouter.post("/:taskId/attachments/sign", signUpload)
taskRouter.post("/:taskId/attachments", registerAttachment)

export default taskRouter