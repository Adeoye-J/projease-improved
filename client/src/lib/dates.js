import { format, startOfToday } from "date-fns"

// Due/start/end dates are stored as UTC midnight (the API receives "yyyy-MM-dd"). Reading them with
// local-time helpers shifts the day for anyone west of UTC, so convert to a local calendar date first.
export const toLocalDate = (value) => {
    if (!value) return null
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return null
    return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
}

// Value for <input type="date"> ("" when there is no date)
export const toInputDate = (value) => {
    if (!value) return ""
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10)
}

export const formatDate = (value, pattern = "dd MMM yyyy") => {
    const d = toLocalDate(value)
    return d ? format(d, pattern) : "—"
}

// Real timestamps (createdAt / updatedAt) are not date-only, so they use the normal local conversion
export const formatTimestamp = (value, pattern = "dd MMM yyyy, HH:mm") => {
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? "—" : format(d, pattern)
}

export const todayInput = () => format(new Date(), "yyyy-MM-dd")

// A task is overdue once its due day is before today and it is not done
export const isOverdue = (task) => {
    const due = toLocalDate(task?.due_date)
    return Boolean(due) && task.status !== "DONE" && due < startOfToday()
}
