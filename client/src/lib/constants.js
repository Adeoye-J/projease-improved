import { Bug, GitCommit, MessageSquare, Square, Zap } from "lucide-react"

// One source of truth for the labels and colours of every enum the API returns.
// Tone names map to the palette in index.css; classes are written out in full so Tailwind can see them.
export const TONES = {
    iris: { chip: "bg-brand-soft text-iris-ink", dot: "bg-brand", bar: "bg-brand", text: "text-iris-ink", soft: "bg-brand-soft" },
    mint: { chip: "bg-mint/15 text-mint-ink", dot: "bg-mint", bar: "bg-mint", text: "text-mint-ink", soft: "bg-mint/15" },
    sun: { chip: "bg-sun/25 text-sun-ink", dot: "bg-sun", bar: "bg-sun", text: "text-sun-ink", soft: "bg-sun/25" },
    coral: { chip: "bg-coral/15 text-coral-ink", dot: "bg-coral", bar: "bg-coral", text: "text-coral-ink", soft: "bg-coral/15" },
    sky: { chip: "bg-sky/15 text-sky-ink", dot: "bg-sky", bar: "bg-sky", text: "text-sky-ink", soft: "bg-sky/15" },
    slate: { chip: "bg-surface-2 text-ink-2", dot: "bg-ink-3", bar: "bg-ink-3", text: "text-ink-2", soft: "bg-surface-2" },
}

export const PROJECT_STATUS = {
    PLANNING: { label: "Planning", tone: "slate" },
    ACTIVE: { label: "Active", tone: "mint" },
    ON_HOLD: { label: "On hold", tone: "sun" },
    COMPLETED: { label: "Completed", tone: "sky" },
    CANCELLED: { label: "Cancelled", tone: "coral" },
}

export const TASK_STATUS = {
    TODO: { label: "To do", tone: "slate" },
    IN_PROGRESS: { label: "In progress", tone: "sun" },
    DONE: { label: "Done", tone: "mint" },
}

// Higher priority = warmer colour
export const PRIORITY = {
    LOW: { label: "Low", tone: "sky" },
    MEDIUM: { label: "Medium", tone: "sun" },
    HIGH: { label: "High", tone: "coral" },
}

export const TASK_TYPE = {
    TASK: { label: "Task", tone: "mint", icon: Square },
    BUG: { label: "Bug", tone: "coral", icon: Bug },
    FEATURE: { label: "Feature", tone: "iris", icon: Zap },
    IMPROVEMENT: { label: "Improvement", tone: "sky", icon: GitCommit },
    OTHER: { label: "Other", tone: "sun", icon: MessageSquare },
}

export const optionsOf = (map) => Object.entries(map).map(([value, { label }]) => ({ value, label }))
