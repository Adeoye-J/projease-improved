import { useCallback, useEffect, useRef } from "react"
import { useAuth } from "@clerk/react"
import { useSelector } from "react-redux"

// Who is the signed-in person, and what may they do in the current workspace?
// These mirror the rules enforced by the API (the API remains the authority):
//  - workspace ADMINs create projects and invite people
//  - a project's lead edits tasks, adds project members and deletes tasks
export const usePermissions = () => {
    const { userId } = useAuth()
    const workspace = useSelector((state) => state.workspace.currentWorkspace)
    const role = workspace?.members?.find((m) => m.userId === userId)?.role
    const isAdmin = role === "ADMIN"

    return {
        userId,
        role,
        isAdmin,
        isLead: (project) => Boolean(project) && project.team_lead === userId,
        canEditProject: (project) => isAdmin || (Boolean(project) && project.team_lead === userId),
    }
}

// Clerk's getToken is not guaranteed to keep the same identity between renders. Effects that poll or
// fetch must not re-run (and cancel their in-flight request) just because it changed, so this returns a
// function that never changes but always calls the latest getToken.
export const useStableGetToken = () => {
    const { getToken } = useAuth()
    const latest = useRef(getToken)
    useEffect(() => { latest.current = getToken })
    return useCallback((...args) => latest.current(...args), [])
}
