import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api, { authHeaders, errorMessage } from "../configs/api";

export const fetchWorkspaces = createAsyncThunk(
    "workspace/fetchWorkspaces",
    async ({ getToken }, { rejectWithValue }) => {
        try {
            const { data } = await api.get("/api/workspaces", await authHeaders(getToken))
            return data.workspaces || []
        } catch (error) {
            // Surface the failure instead of pretending the user simply has no workspaces
            return rejectWithValue(errorMessage(error))
        }
    }
)

const readSavedWorkspaceId = () => {
    try { return localStorage.getItem("currentWorkspaceId") } catch { return null }
}
const saveWorkspaceId = (id) => {
    try { localStorage.setItem("currentWorkspaceId", id) } catch { /* storage unavailable */ }
}

const initialState = {
    workspaces: [],
    currentWorkspace: null,
    loading: false,      // true only during the very first load (drives the full-screen loader)
    initialized: false,  // true once the first fetch has finished, successfully or not
    error: null,
};

// Every mutation edits the workspace inside `workspaces`, then points `currentWorkspace` at it again.
// That keeps the two in sync without editing the same data through two different paths.
const currentIndex = (state) => state.workspaces.findIndex((w) => w.id === state.currentWorkspace?.id)
const resync = (state) => {
    state.currentWorkspace = state.workspaces.find((w) => w.id === state.currentWorkspace?.id) ?? null
}
const withCurrentProject = (state, projectId, fn) => {
    const i = currentIndex(state)
    if (i === -1) return
    const project = state.workspaces[i].projects.find((p) => p.id === projectId)
    if (project) fn(project)
}

const workspaceSlice = createSlice({
    name: "workspace",
    initialState,
    reducers: {
        setCurrentWorkspace: (state, action) => {
            const found = state.workspaces.find((w) => w.id === action.payload)
            if (!found) return
            saveWorkspaceId(action.payload)
            state.currentWorkspace = found
        },
        addProject: (state, action) => {
            const i = currentIndex(state)
            if (i === -1) return
            state.workspaces[i].projects.push(action.payload)
            resync(state)
        },
        // The API returns the project without its members/tasks, so merge instead of replacing
        updateProject: (state, action) => {
            withCurrentProject(state, action.payload.id, (project) => Object.assign(project, action.payload))
            resync(state)
        },
        removeProject: (state, action) => {
            const i = currentIndex(state)
            if (i === -1) return
            state.workspaces[i].projects = state.workspaces[i].projects.filter((p) => p.id !== action.payload)
            resync(state)
        },
        removeProjectMember: (state, action) => {
            const { projectId, userId } = action.payload
            withCurrentProject(state, projectId, (project) => {
                project.members = project.members.filter((m) => m.userId !== userId)
            })
            resync(state)
        },
        addProjectMember: (state, action) => {
            const { projectId, member } = action.payload
            withCurrentProject(state, projectId, (project) => {
                if (!project.members.some((m) => m.userId === member.userId)) project.members.push(member)
            })
            resync(state)
        },
        addTask: (state, action) => {
            withCurrentProject(state, action.payload.projectId, (project) => {
                project.tasks.push({ comments: [], ...action.payload })
            })
            resync(state)
        },
        updateTask: (state, action) => {
            withCurrentProject(state, action.payload.projectId, (project) => {
                project.tasks = project.tasks.map((t) => (t.id === action.payload.id ? { ...t, ...action.payload } : t))
            })
            resync(state)
        },
        // payload: array of task ids
        deleteTask: (state, action) => {
            const i = currentIndex(state)
            if (i === -1) return
            state.workspaces[i].projects.forEach((p) => {
                p.tasks = p.tasks.filter((t) => !action.payload.includes(t.id))
            })
            resync(state)
        },
    },
    extraReducers: (builder) => {
        builder.addCase(fetchWorkspaces.pending, (state) => {
            if (!state.initialized) state.loading = true
        });
        builder.addCase(fetchWorkspaces.fulfilled, (state, action) => {
            state.workspaces = action.payload;
            state.error = null

            // Keep the current workspace if it still exists, else the saved one, else the first
            const wanted = state.currentWorkspace?.id ?? readSavedWorkspaceId()
            state.currentWorkspace =
                action.payload.find((w) => w.id === wanted) ?? action.payload[0] ?? null

            state.loading = false
            state.initialized = true
        });
        builder.addCase(fetchWorkspaces.rejected, (state, action) => {
            state.loading = false
            state.initialized = true
            state.error = action.payload || "Could not load your workspaces."
        });
    }
});

export const { setCurrentWorkspace, addProject, updateProject, removeProject, removeProjectMember, addProjectMember, addTask, updateTask, deleteTask } = workspaceSlice.actions;
export default workspaceSlice.reducer;
