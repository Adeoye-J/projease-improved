import express from "express"
import { addMember, createProject, deleteProject, removeMember, updateProject } from "../controllers/projectController.js"
import { getProjectActivity } from "../controllers/activityController.js"

const projectRouter = express.Router()

projectRouter.post("/", createProject)
projectRouter.put("/", updateProject)
projectRouter.post("/:projectId/addMember", addMember)
projectRouter.delete("/:projectId/members/:memberUserId", removeMember)
projectRouter.get("/:projectId/activity", getProjectActivity)
projectRouter.delete("/:projectId", deleteProject)

export default projectRouter
