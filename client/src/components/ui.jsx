import { useEffect, useId, useRef } from "react"
import { Loader2Icon, XIcon } from "lucide-react"
import { TONES } from "../lib/constants"

export const cx = (...parts) => parts.filter(Boolean).join(" ")

/* ───────────── Badge: coloured status/priority/type chip ───────────── */
export const Badge = ({ tone = "slate", dot = false, icon: Icon, children, className = "" }) => (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", TONES[tone].chip, className)}>
        {dot && <span className={cx("size-1.5 rounded-full", TONES[tone].dot)} />}
        {Icon && <Icon className="size-3.5" />}
        {children}
    </span>
)

/* ───────────── Avatar with initials fallback (image may be empty or fail to load) ───────────── */
const AVATAR_TINTS = ["bg-brand-soft text-iris-ink", "bg-mint/20 text-mint-ink", "bg-sun/30 text-sun-ink", "bg-coral/20 text-coral-ink", "bg-sky/20 text-sky-ink"]

export const Avatar = ({ user, size = "size-8", className = "" }) => {
    const name = user?.name || user?.email || "?"
    const initial = name.trim()[0]?.toUpperCase() || "?"
    const tint = AVATAR_TINTS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_TINTS.length]
    return (
        <span className={cx("relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full text-xs font-bold", size, tint, className)} title={name}>
            <span aria-hidden="true">{initial}</span>
            {user?.image && (
                <img src={user.image} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" onError={(e) => { e.currentTarget.style.display = "none" }} />
            )}
        </span>
    )
}

/* ───────────── Progress bar ───────────── */
export const ProgressBar = ({ value = 0, tone = "iris", className = "" }) => {
    const pct = Math.max(0, Math.min(100, Number(value) || 0))
    return (
        <div className={cx("h-2 w-full overflow-hidden rounded-full bg-surface-2", className)} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className={cx("h-full rounded-full transition-[width] duration-500", TONES[tone].bar)} style={{ width: `${pct}%` }} />
        </div>
    )
}

/* ───────────── Spinner / loading ───────────── */
export const Spinner = ({ className = "size-5" }) => <Loader2Icon className={cx("animate-spin text-brand", className)} aria-label="Loading" />

export const FullScreenLoader = ({ label = "Loading your workspace…" }) => (
    <div className="grid min-h-screen place-items-center bg-canvas" role="status">
        <div className="flex flex-col items-center gap-3 text-ink-3">
            <Spinner className="size-8" />
            <p className="text-sm">{label}</p>
        </div>
    </div>
)

export const Skeleton = ({ className = "" }) => <div className={cx("skeleton", className)} aria-hidden="true" />

/* ───────────── Page header ───────────── */
export const PageHeader = ({ title, description, actions, className = "" }) => (
    <div className={cx("flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center", className)}>
        <div className="min-w-0">
            <h1 className="text-[1.75rem] font-bold sm:text-[2rem]">{title}</h1>
            {description && <p className="mt-1 text-ink-3">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
)

/* ───────────── Empty state: an invitation to act ───────────── */
export const EmptyState = ({ icon: Icon, title, description, action, tone = "iris", className = "" }) => (
    <div className={cx("flex flex-col items-center px-6 py-14 text-center", className)}>
        {Icon && (
            <div className={cx("mb-5 grid size-16 place-items-center rounded-2xl", TONES[tone].soft)}>
                <Icon className={cx("size-8", TONES[tone].text)} />
            </div>
        )}
        <h3 className="text-lg font-semibold">{title}</h3>
        {description && <p className="mt-1.5 max-w-sm text-sm text-ink-3">{description}</p>}
        {action && <div className="mt-5">{action}</div>}
    </div>
)

/* ───────────── Error state with retry ───────────── */
export const ErrorState = ({ title = "Something went wrong", message, onRetry }) => (
    <div className="grid min-h-screen place-items-center bg-canvas p-6">
        <div className="card max-w-md p-8 text-center">
            <h2 className="text-xl font-bold">{title}</h2>
            {message && <p className="mt-2 text-sm text-ink-3">{message}</p>}
            {onRetry && <button className="btn btn-primary mt-6" onClick={onRetry}>Try again</button>}
        </div>
    </div>
)

/* ───────────── Form field wrapper ───────────── */
export const Field = ({ label, hint, error, htmlFor, className = "", children }) => (
    <div className={className}>
        {label && <label htmlFor={htmlFor} className="label">{label}</label>}
        {children}
        {hint && !error && <p className="mt-1 text-xs text-ink-3">{hint}</p>}
        {error && <p className="mt-1 text-xs font-medium text-coral-ink" role="alert">{error}</p>}
    </div>
)

/* ───────────── Modal dialog ─────────────
   Closes on Escape and backdrop click, locks page scroll, focuses the first field,
   and is a bottom sheet on phones so forms stay reachable with the keyboard open. */
export const Modal = ({ open, onClose, title, subtitle, icon: Icon, size = "max-w-lg", children }) => {
    const titleId = useId()
    const panelRef = useRef(null)

    useEffect(() => {
        if (!open) return
        const previouslyFocused = document.activeElement
        const onKey = (e) => { if (e.key === "Escape") onClose() }
        document.addEventListener("keydown", onKey)
        const { overflow } = document.body.style
        document.body.style.overflow = "hidden"
        const t = setTimeout(() => panelRef.current?.querySelector("input, select, textarea, button:not([data-close])")?.focus(), 30)
        return () => {
            clearTimeout(t)
            document.removeEventListener("keydown", onKey)
            document.body.style.overflow = overflow
            previouslyFocused?.focus?.()
        }
    }, [open, onClose])

    if (!open) return null

    return (
        <div className="anim-fade fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
            <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} className={cx("anim-pop card relative flex max-h-[92vh] w-full flex-col rounded-b-none shadow-2xl shadow-brand/10 sm:rounded-2xl", size)}>
                <div className="flex items-start gap-3 border-b border-line px-5 py-4 sm:px-6">
                    {Icon && <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-iris-ink"><Icon className="size-5" /></span>}
                    <div className="min-w-0 flex-1">
                        <h2 id={titleId} className="text-lg font-bold">{title}</h2>
                        {subtitle && <p className="mt-0.5 text-sm text-ink-3">{subtitle}</p>}
                    </div>
                    <button data-close type="button" onClick={onClose} className="btn btn-ghost -mr-2 -mt-1 !p-2" aria-label="Close dialog"><XIcon className="size-5" /></button>
                </div>
                <div className="overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
            </div>
        </div>
    )
}

/* ───────────── Modal footer buttons ───────────── */
export const ModalActions = ({ onCancel, submitLabel, busyLabel, busy, disabled, danger }) => (
    <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className="btn btn-secondary">Cancel</button>
        <button type="submit" disabled={busy || disabled} className={cx("btn", danger ? "btn-danger" : "btn-primary")}>
            {busy && <Loader2Icon className="size-4 animate-spin" />}
            {busy ? busyLabel : submitLabel}
        </button>
    </div>
)

/* ───────────── Stat tile: tinted wash + solid icon chip ───────────── */
export const StatTile = ({ icon: Icon, label, value, hint, tone = "iris" }) => (
    <div className="card relative overflow-hidden p-5">
        <span className={cx("pointer-events-none absolute -right-8 -top-8 size-28 rounded-full opacity-[.14]", TONES[tone].bar)} aria-hidden="true" />
        <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
                <p className="text-sm font-medium text-ink-3">{label}</p>
                <p className="mt-1.5 font-display text-[2.1rem] font-bold leading-none tracking-tight">{value}</p>
                {hint && <p className="mt-2.5 truncate text-xs text-ink-3">{hint}</p>}
            </div>
            <span className={cx("grid size-10 shrink-0 place-items-center rounded-xl", TONES[tone].soft)}>
                <Icon className={cx("size-5", TONES[tone].text)} />
            </span>
        </div>
    </div>
)

/* ───────────── Tabs-style segmented heading used in cards ───────────── */
export const CardHeader = ({ title, action, icon: Icon }) => (
    <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="flex items-center gap-2 text-base font-bold">{Icon && <Icon className="size-4 text-ink-3" />}{title}</h2>
        {action}
    </div>
)
