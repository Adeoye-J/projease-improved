// Shared HTTP helpers for controllers.
// Keeps the `{ message }` response shape the client already relies on, but stops leaking raw
// database error codes/messages to the browser.

const PRISMA_ERRORS = {
    P2002: [409, "That record already exists."],
    P2003: [400, "A referenced record does not exist."],
    P2025: [404, "Record not found."],
}

export const handleError = (res, error) => {
    console.error(error)
    const mapped = PRISMA_ERRORS[error?.code]
    if (mapped) return res.status(mapped[0]).json({ message: mapped[1] })
    return res.status(500).json({ message: "Something went wrong. Please try again." })
}

export const badRequest = (res, message) => res.status(400).json({ message })

export const ENUMS = {
    ProjectStatus: ["ACTIVE", "PLANNING", "COMPLETED", "ON_HOLD", "CANCELLED"],
    Priority: ["LOW", "MEDIUM", "HIGH"],
    TaskStatus: ["TODO", "IN_PROGRESS", "DONE"],
    TaskType: ["TASK", "BUG", "FEATURE", "IMPROVEMENT", "OTHER"],
}

// undefined => "not provided" (ok), otherwise must be a member of the enum
export const isValidEnum = (name, value) => value === undefined || ENUMS[name].includes(value)

// Returns a Date, null (explicitly cleared) or undefined (not provided). Returns false if invalid.
export const parseOptionalDate = (value) => {
    if (value === undefined) return undefined
    if (value === null || value === "") return null
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? false : date
}

export const isValidProgress = (value) =>
    value === undefined || (Number.isInteger(value) && value >= 0 && value <= 100)
