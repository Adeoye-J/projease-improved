// Projease mark: a cobalt tile with a lime-checked task row and a progress bar
export const LogoMark = ({ className = "size-8" }) => (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="#2D5BFF" />
        <rect x="7" y="8" width="18" height="4.5" rx="2.25" fill="#fff" opacity=".95" />
        <path d="m8.4 18.2 1.9 1.9 3.3-3.7" fill="none" stroke="#C8F25B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="16" y="17" width="9" height="3.4" rx="1.7" fill="#FFB020" />
        <rect x="7" y="23" width="18" height="2.6" rx="1.3" fill="#fff" opacity=".35" />
        <rect x="7" y="23" width="11" height="2.6" rx="1.3" fill="#C8F25B" />
    </svg>
)

const Logo = ({ className = "", textClassName = "text-ink" }) => (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
        <LogoMark />
        <span className={`font-display text-[1.3rem] font-bold tracking-tight ${textClassName}`}>Projease</span>
    </span>
)

export default Logo
