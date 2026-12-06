import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@clerk/react";
import {
    ArrowRightIcon, BellRingIcon, CalendarDaysIcon, ChartColumnIcon, CheckIcon, FolderKanbanIcon, LayersIcon,
    ListChecksIcon, Columns3Icon, MailIcon, MenuIcon, MessageCircleIcon, MoonIcon, SunIcon, UserPlusIcon, UsersIcon, XIcon,
} from "lucide-react";
import Logo from "../components/Logo";
import { Avatar, Badge, ProgressBar, cx } from "../components/ui";
import { toggleTheme } from "../features/themeSlice";
import api from "../configs/api";
import { annualSaving, formatMoney } from "../lib/format";
import { PRIORITY, TASK_STATUS, TASK_TYPE } from "../lib/constants";

/* ════════════════════════════════════════════════════════════════════════════
   Motion layer. Self-contained (no animation library): CSS keyframes + a few small hooks.
   Everything honours prefers-reduced-motion, and loops pause when off-screen or the tab is hidden.
   ════════════════════════════════════════════════════════════════════════════ */
const CSS = `
.lp-reveal{opacity:0;transition:opacity .8s cubic-bezier(.2,.7,.2,1),transform .8s cubic-bezier(.2,.7,.2,1)}
.lp-up{transform:translateY(30px)}.lp-left{transform:translateX(-30px)}.lp-scale{transform:scale(.94)}
.lp-reveal.is-in{opacity:1;transform:none}

@keyframes lp-word{from{transform:translateY(112%)}to{transform:none}}
@keyframes lp-rise{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
@keyframes lp-drift-a{0%,100%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(60px,40px,0) scale(1.12)}}
@keyframes lp-drift-b{0%,100%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(-70px,30px,0) scale(1.1)}}
@keyframes lp-flow{0%{background-position:0% 50%}100%{background-position:200% 50%}}
@keyframes lp-marquee{to{transform:translateX(-50%)}}
@keyframes lp-pop{0%{transform:scale(.7);opacity:.2}60%{transform:scale(1.08);opacity:1}100%{transform:scale(1)}}
@keyframes lp-toast{from{opacity:0;transform:translateY(-10px) scale(.96)}to{opacity:1;transform:none}}
@keyframes lp-pulse{0%{box-shadow:0 0 0 0 color-mix(in oklab,var(--mint) 55%,transparent)}100%{box-shadow:0 0 0 9px transparent}}
@keyframes lp-grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes lp-rowin{from{opacity:0;transform:translateX(-14px)}to{opacity:1;transform:none}}
@keyframes lp-cell{from{opacity:0;transform:scale(.5)}to{opacity:1;transform:none}}
@keyframes lp-dash{from{stroke-dasharray:0 var(--C)}to{stroke-dasharray:var(--len) var(--C)}}
@keyframes lp-timer{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes lp-panel{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes lp-ring{0%{transform:scale(1);opacity:.55}100%{transform:scale(1.9);opacity:0}}
@keyframes lp-sheen{0%,70%{transform:translateX(-120%) skewX(-18deg)}100%{transform:translateX(320%) skewX(-18deg)}}

.lp-mask{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.12em;margin-bottom:-.12em}
.lp-word{display:inline-block;transform:translateY(112%);animation:lp-word .85s cubic-bezier(.2,.8,.2,1) forwards}
.lp-rise{opacity:0;animation:lp-rise .9s cubic-bezier(.2,.7,.2,1) forwards}
.lp-grad-text{background:linear-gradient(100deg,var(--brand),var(--coral),var(--sun),var(--brand));background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:lp-word .85s cubic-bezier(.2,.8,.2,1) forwards,lp-flow 7s linear infinite}
.lp-blob-a{animation:lp-drift-a 18s ease-in-out infinite}.lp-blob-b{animation:lp-drift-b 22s ease-in-out infinite}
.lp-dots{background-image:radial-gradient(color-mix(in oklab,var(--ink) 16%,transparent) 1px,transparent 1.2px);background-size:26px 26px;-webkit-mask-image:radial-gradient(ellipse 70% 60% at 50% 30%,#000 30%,transparent 75%);mask-image:radial-gradient(ellipse 70% 60% at 50% 30%,#000 30%,transparent 75%)}
.lp-tilt{transition:transform .35s ease-out;transform-style:preserve-3d;will-change:transform}
.lp-marquee{animation:lp-marquee 38s linear infinite}.lp-marquee-wrap:hover .lp-marquee{animation-play-state:paused}
.lp-badge-pop{animation:lp-pop .45s cubic-bezier(.3,1.4,.5,1)}
.lp-toast{animation:lp-toast .45s cubic-bezier(.2,.8,.2,1) both}
.lp-live{animation:lp-pulse 1.8s ease-out infinite}
.lp-bar{transform-origin:bottom;animation:lp-grow .9s cubic-bezier(.2,.8,.2,1) both}
.lp-rowin{animation:lp-rowin .55s cubic-bezier(.2,.8,.2,1) both}
.lp-cell{animation:lp-cell .45s cubic-bezier(.3,1.3,.5,1) both}
.lp-seg{animation:lp-dash 1.1s cubic-bezier(.3,.8,.3,1) both}
.lp-timer{transform-origin:left;animation:lp-timer 6.5s linear forwards}
.lp-panel{animation:lp-panel .5s cubic-bezier(.2,.8,.2,1) both}
.lp-ring{animation:lp-ring 2.4s ease-out infinite}
.lp-shine{position:relative;overflow:hidden}
.lp-shine::after{content:"";position:absolute;inset:0 auto 0 0;width:38%;background:linear-gradient(90deg,transparent,rgb(255 255 255/.38),transparent);transform:translateX(-120%) skewX(-18deg);animation:lp-sheen 5.5s ease-in-out infinite;pointer-events:none}
.lp-spot{position:relative;overflow:hidden;transition:border-color .25s,box-shadow .25s,transform .25s}
.lp-spot::before{content:"";position:absolute;inset:0;background:radial-gradient(340px circle at var(--mx,50%) var(--my,50%),color-mix(in oklab,var(--brand) 16%,transparent),transparent 70%);opacity:0;transition:opacity .3s;pointer-events:none}
.lp-spot:hover{border-color:color-mix(in oklab,var(--brand) 45%,var(--line))}.lp-spot:hover::before{opacity:1}
.lp-line{transform-origin:left;transform:scaleX(0);transition:transform 1.6s cubic-bezier(.4,.1,.2,1) .2s}
.lp-line-v{transform-origin:top;transform:scaleY(0);transition:transform 1.6s cubic-bezier(.4,.1,.2,1) .2s}
.is-in .lp-line,.is-in .lp-line-v{transform:none}
.lp-nav-link{position:relative}
.lp-nav-link::after{content:"";position:absolute;left:.75rem;right:.75rem;bottom:.3rem;height:2px;border-radius:2px;background:var(--brand);transform:scaleX(0);transition:transform .3s}
.lp-nav-link[data-active="true"]::after,.lp-nav-link:hover::after{transform:scaleX(1)}

@media (prefers-reduced-motion:reduce){
  .lp-reveal{opacity:1!important;transform:none!important;transition:none!important}
  .lp-word,.lp-rise{opacity:1;transform:none;animation:none}
  .lp-grad-text{transform:none;animation:none}
  .lp-marquee{animation:none;flex-wrap:wrap}.lp-timer{animation:none;transform:scaleX(1)}
  .lp-shine::after,.lp-ring,.lp-live,.lp-blob-a,.lp-blob-b{animation:none}
  .lp-bar,.lp-rowin,.lp-cell,.lp-seg,.lp-panel,.lp-toast,.lp-badge-pop{animation:none}
  .lp-line,.lp-line-v{transform:none;transition:none}
}
`;

const useReducedMotion = () => {
    const [reduced, setReduced] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    useEffect(() => {
        const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        const onChange = () => setReduced(mq.matches);
        mq.addEventListener("change", onChange);
        return () => mq.removeEventListener("change", onChange);
    }, []);
    return reduced;
};

// Resolves to true once the element scrolls into view (or while it is in view when once=false)
const useInView = ({ threshold = 0.15, once = true, rootMargin = "0px 0px -8% 0px" } = {}) => {
    const ref = useRef(null);
    const [inView, setInView] = useState(false);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (!("IntersectionObserver" in window)) { setInView(true); return; }
        const io = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) { setInView(true); if (once) io.disconnect(); }
            else if (!once) setInView(false);
        }, { threshold, rootMargin });
        io.observe(el);
        return () => io.disconnect();
    }, [threshold, once, rootMargin]);
    return [ref, inView];
};

// Ease a number up to `target` once `active` becomes true
const useCountUp = (target, active, ms = 1100) => {
    const [value, setValue] = useState(0);
    useEffect(() => {
        if (!active) return;
        let raf;
        const start = performance.now();
        const tick = (now) => {
            const p = Math.min(1, (now - start) / ms);
            setValue(target * (1 - Math.pow(1 - p, 3)));
            if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [target, active, ms]);
    return Math.round(value);
};

// Eases between successive targets (used for the live progress figure in the hero)
const useTween = (target, ms = 700) => {
    const [value, setValue] = useState(target);
    const from = useRef(target);
    useEffect(() => {
        const a = from.current;
        const start = performance.now();
        let raf;
        const tick = (now) => {
            const p = Math.min(1, (now - start) / ms);
            const v = a + (target - a) * (1 - Math.pow(1 - p, 3));
            from.current = v;
            setValue(v);
            if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [target, ms]);
    return Math.round(value);
};

const Reveal = ({ as: Tag = "div", delay = 0, variant = "up", className = "", style, children, ...rest }) => {
    const [ref, inView] = useInView();
    return (
        <Tag ref={ref} className={cx("lp-reveal", `lp-${variant}`, inView && "is-in", className)} style={{ ...style, transitionDelay: inView ? `${delay}ms` : "0ms" }} {...rest}>
            {children}
        </Tag>
    );
};

// Card whose soft highlight follows the cursor
const Spot = ({ className = "", children }) => {
    const onMove = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    return <article onMouseMove={onMove} className={cx("card lp-spot", className)}><div className="relative">{children}</div></article>;
};

// Gentle 3D tilt toward the pointer (mouse devices only)
const Tilt = ({ className = "", children }) => {
    const ref = useRef(null);
    const reduced = useReducedMotion();
    const onMove = (e) => {
        const el = ref.current;
        if (reduced || !el || !window.matchMedia("(hover: hover)").matches) return;
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(1300px) rotateY(${x * 6}deg) rotateX(${-y * 5}deg)`;
    };
    const onLeave = () => { if (ref.current) ref.current.style.transform = ""; };
    return <div ref={ref} onMouseMove={onMove} onMouseLeave={onLeave} className={cx("lp-tilt", className)}>{children}</div>;
};

/* ───────────────────────── Shared product-window chrome ───────────────────────── */
const AppWindow = ({ title, label, className = "", children }) => (
    <div className={cx("card overflow-hidden shadow-2xl shadow-brand/15", className)} role="img" aria-label={label}>
        <div className="flex items-center gap-2 border-b border-line bg-surface-2/70 px-4 py-2.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-coral/80" /><span className="size-2.5 rounded-full bg-sun/90" /><span className="size-2.5 rounded-full bg-mint/90" />
            <span className="ml-3 truncate text-xs font-medium text-ink-3">{title}</span>
        </div>
        <div aria-hidden="true">{children}</div>
    </div>
);

/* ───────────────────────── Header ───────────────────────── */
const NAV = [
    { label: "Product", href: "#product", id: "product" },
    { label: "Features", href: "#features", id: "features" },
    { label: "How it works", href: "#how-it-works", id: "how-it-works" },
    { label: "Roles", href: "#roles", id: "roles" },
];
const PRICING_NAV = { label: "Pricing", href: "#pricing", id: "pricing" };
// Pricing only appears when the server has billing turned on
const navFor = (pricing) => (pricing ? [...NAV, PRICING_NAV] : NAV);

// Public plans and prices come from the server's pricing config; null while loading, or if billing is off / unreachable
const usePublicPricing = () => {
    const [pricing, setPricing] = useState(null);
    useEffect(() => {
        let cancelled = false;
        api.get("/api/billing/plans").then(({ data }) => { if (!cancelled && data.enabled) setPricing(data); }).catch(() => {});
        return () => { cancelled = true; };
    }, []);
    return pricing;
};

const Header = ({ isSignedIn, pricing }) => {
    const NAV_ITEMS = navFor(pricing);
    const [open, setOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const [active, setActive] = useState("");
    const barRef = useRef(null);
    const dispatch = useDispatch();
    const theme = useSelector((s) => s.theme.theme);

    // Scroll progress bar + condensed header
    useEffect(() => {
        let raf = 0;
        const update = () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => {
                const y = window.scrollY;
                setScrolled(y > 8);
                const max = document.documentElement.scrollHeight - window.innerHeight;
                if (barRef.current) barRef.current.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
            });
        };
        update();
        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
    }, []);

    // Highlight the nav link of the section in view
    useEffect(() => {
        const els = navFor(pricing).map((n) => document.getElementById(n.id)).filter(Boolean);
        if (!els.length || !("IntersectionObserver" in window)) return;
        const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); }), { rootMargin: "-45% 0px -50% 0px" });
        els.forEach((el) => io.observe(el));
        return () => io.disconnect();
    }, [pricing]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [open]);

    return (
        <>
            <div ref={barRef} className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left scale-x-0 bg-gradient-to-r from-brand via-coral to-sun" aria-hidden="true" />
            <header className={cx("sticky top-0 z-50 border-b transition-all duration-300", scrolled ? "border-line/80 bg-canvas/85 shadow-sm shadow-ink/5 backdrop-blur-xl" : "border-transparent bg-transparent")}>
                <div className={cx("mx-auto flex max-w-6xl items-center justify-between px-4 transition-all duration-300 sm:px-6", scrolled ? "h-14" : "h-[4.5rem]")}>
                    <Link to="/" aria-label="Projease home" className="transition-transform hover:scale-[1.03]"><Logo /></Link>

                    <nav className="hidden items-center md:flex" aria-label="Page sections">
                        {NAV_ITEMS.map((n) => (
                            <a key={n.href} href={n.href} data-active={active === n.id} className="lp-nav-link rounded-lg px-3 py-2 text-sm font-medium text-ink-2 transition-colors hover:text-ink data-[active=true]:text-ink">{n.label}</a>
                        ))}
                    </nav>

                    <div className="flex items-center gap-2">
                        <button onClick={() => dispatch(toggleTheme())} className="btn btn-ghost group !p-2" aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}>
                            <span className="block transition-transform duration-500 group-hover:rotate-[24deg]">
                                {theme === "light" ? <MoonIcon className="size-[18px]" /> : <SunIcon className="size-[18px] text-sun" />}
                            </span>
                        </button>
                        {isSignedIn ? (
                            <Link to="/dashboard" className="btn btn-primary">Open dashboard</Link>
                        ) : (
                            <>
                                <Link to="/sign-in" className="btn btn-ghost hidden sm:inline-flex">Sign in</Link>
                                <Link to="/sign-up" className="btn btn-primary">Get started</Link>
                            </>
                        )}
                        <button onClick={() => setOpen((o) => !o)} className="btn btn-ghost !p-2 md:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>
                            {open ? <XIcon className="size-5" /> : <MenuIcon className="size-5" />}
                        </button>
                    </div>
                </div>

                {/* Mobile menu: height animates via grid rows */}
                {/* Overlays the page (absolute) so opening/closing never shifts the layout or breaks anchor scrolling */}
                <div className={cx("absolute inset-x-0 top-full grid transition-[grid-template-rows] duration-300 md:hidden", open ? "grid-rows-[1fr] border-b border-line bg-canvas/95 shadow-xl shadow-ink/10 backdrop-blur-xl" : "grid-rows-[0fr]")}>
                    <nav className="overflow-hidden" aria-label="Page sections" aria-hidden={!open}>
                        <div className="space-y-1 px-4 pb-4 pt-1">
                            {NAV_ITEMS.map((n, i) => (
                                <a key={n.href} href={n.href} tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}
                                    className="block rounded-lg px-3 py-3 font-medium text-ink-2 transition-all hover:bg-surface-2"
                                    style={{ opacity: open ? 1 : 0, transform: open ? "none" : "translateY(-6px)", transitionDelay: open ? `${80 + i * 50}ms` : "0ms" }}>{n.label}</a>
                            ))}
                            {!isSignedIn && <Link to="/sign-in" tabIndex={open ? 0 : -1} className="block rounded-lg px-3 py-3 font-medium text-ink-2 hover:bg-surface-2">Sign in</Link>}
                        </div>
                    </nav>
                </div>
            </header>
        </>
    );
};

/* ───────────────────────── Hero ───────────────────────── */
const HERO_TASKS = [
    { title: "Draft launch checklist", type: "TASK", who: "Amara O.", due: "Dec 12" },
    { title: "Fix redirect after sign-in", type: "BUG", who: "Tunde A.", due: "Dec 14" },
    { title: "Design the pricing page", type: "FEATURE", who: "Ngozi E.", due: "Dec 18" },
    { title: "Speed up the reports query", type: "IMPROVEMENT", who: "Chidi N.", due: "Dec 9" },
];
// A scripted loop: tasks move To do → In progress → Done, the way a real project moves
const T = "TODO", P = "IN_PROGRESS", D = "DONE";
const FRAMES = [[T, T, T, T], [P, T, T, T], [P, P, T, T], [D, P, T, T], [D, P, P, T], [D, D, P, T], [D, D, P, P], [D, D, D, P], [D, D, D, D], [D, D, D, D]];
const BAR = { TODO: "bg-line", IN_PROGRESS: "bg-sun", DONE: "bg-mint" };

const HeroDemo = () => {
    const reduced = useReducedMotion();
    const [ref, visible] = useInView({ once: false, threshold: 0.25, rootMargin: "0px" });
    const [frame, setFrame] = useState(0);

    useEffect(() => {
        if (reduced || !visible) return;
        const id = setInterval(() => { if (!document.hidden) setFrame((f) => (f + 1) % FRAMES.length); }, 1900);
        return () => clearInterval(id);
    }, [reduced, visible]);

    const f = reduced ? 8 : frame;
    const statuses = FRAMES[f];
    const done = statuses.filter((s) => s === D).length;
    const pct = useTween(done * 25);
    const toast = f <= 1 ? "assign" : f === 3 || f === 4 ? "remind" : null;

    return (
        <div ref={ref} className="relative">
            <AppWindow title="Website relaunch · Tasks" label="Animated preview of the Projease task list: sample tasks move from to do, to in progress, to done while the project progress rises">
                <div className="p-3 sm:p-4">
                    <div className="mb-3 flex flex-wrap gap-2">
                        {["All statuses", "All types", "All assignees"].map((c) => <span key={c} className="rounded-lg border border-line px-2.5 py-1 text-xs text-ink-3">{c}</span>)}
                    </div>
                    <ul className="divide-y divide-line">
                        {HERO_TASKS.map((t, i) => {
                            const type = TASK_TYPE[t.type];
                            const s = statuses[i];
                            return (
                                <li key={t.title} className="relative grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 py-3 pl-3 sm:grid-cols-[1.6fr_1fr_auto_auto]">
                                    <span className={cx("absolute bottom-2.5 left-0 top-2.5 w-1 rounded-full transition-colors duration-500", BAR[s])} />
                                    <p className={cx("truncate text-sm font-semibold transition-colors duration-500", s === D && "text-ink-3 line-through decoration-mint/70")}>{t.title}</p>
                                    <Badge tone={type.tone} icon={type.icon} className="justify-self-end sm:justify-self-start">{type.label}</Badge>
                                    <div className="hidden sm:block"><Badge key={s} tone={TASK_STATUS[s].tone} dot className="lp-badge-pop">{TASK_STATUS[s].label}</Badge></div>
                                    <span className="hidden items-center gap-2 text-xs text-ink-3 sm:flex"><Avatar user={{ name: t.who }} size="size-6" />{t.due}</span>
                                    <div className="col-span-2 flex items-center gap-2 text-xs text-ink-3 sm:hidden">
                                        <Badge key={s} tone={TASK_STATUS[s].tone} dot className="lp-badge-pop">{TASK_STATUS[s].label}</Badge>
                                        <Avatar user={{ name: t.who }} size="size-5" />{t.who} · {t.due}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                    <div className="hidden h-14 sm:block" />
                </div>
            </AppWindow>

            {/* Live project progress */}
            <div className="card absolute -bottom-8 -left-3 hidden w-60 p-4 shadow-xl shadow-ink/10 sm:block lg:-left-10" aria-hidden="true">
                <p className="text-xs font-semibold text-ink-3">Website relaunch</p>
                <div className="mt-2 flex items-end justify-between">
                    <span className="font-display text-3xl font-bold tabular-nums">{pct}%</span>
                    <Badge tone="mint"><span className="lp-live size-1.5 rounded-full bg-mint" />Active</Badge>
                </div>
                <ProgressBar value={pct} tone="mint" className="mt-3" />
            </div>

            {/* Email notifications, as the app sends them */}
            <div className="absolute -right-3 -top-7 hidden w-60 sm:block lg:-right-8" aria-hidden="true">
                {toast && (
                    <div key={toast} className="lp-toast card flex items-start gap-2.5 p-3.5 shadow-xl shadow-ink/10">
                        <span className={cx("grid size-8 shrink-0 place-items-center rounded-lg", toast === "assign" ? "bg-brand-soft" : "bg-sun/25")}>
                            {toast === "assign" ? <MailIcon className="size-4 text-iris-ink" /> : <BellRingIcon className="size-4 text-sun-ink" />}
                        </span>
                        <div>
                            <p className="text-xs font-bold">{toast === "assign" ? "New task assigned" : "Reminder: Fix redirect after sign-in"}</p>
                            <p className="mt-0.5 text-[11px] text-ink-3">{toast === "assign" ? "Draft launch checklist" : "Due today and not done yet"}</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

const HEADLINE = [
    { t: "Every" }, { t: "project," }, { t: "task" }, { t: "and" }, { t: "deadline" }, { t: "in" },
    { t: "one", g: true }, { t: "workspace.", g: true },
];

const Hero = ({ isSignedIn }) => (
    <section className="relative overflow-hidden">
        {/* Atmosphere */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="lp-dots absolute inset-0" />
            <div className="lp-blob-a absolute -left-24 -top-24 size-[30rem] rounded-full bg-brand/25 blur-3xl" />
            <div className="lp-blob-b absolute -right-20 top-10 size-[26rem] rounded-full bg-coral/20 blur-3xl" />
            <div className="lp-blob-a absolute bottom-0 left-1/3 size-[22rem] rounded-full bg-mint/15 blur-3xl" />
        </div>

        <div className="relative mx-auto grid max-w-6xl items-center gap-16 px-4 pb-24 pt-10 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:gap-12 lg:pb-32 lg:pt-16">
            <div>
                <p className="lp-rise inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3.5 py-1.5 text-xs font-semibold text-ink-2 backdrop-blur" style={{ animationDelay: "60ms" }}>
                    <span className="lp-live size-2 rounded-full bg-mint" />Workspaces · Projects · Tasks · Reminders
                </p>

                <h1 className="mt-6 text-[2.6rem] font-extrabold leading-[1.04] sm:text-6xl">
                    {HEADLINE.map((w, i) => (
                        <span key={i}>
                            <span className="lp-mask"><span className={cx("lp-word", w.g && "lp-grad-text")} style={{ animationDelay: `${180 + i * 85}ms` }}>{w.t}</span></span>{" "}
                        </span>
                    ))}
                </h1>

                <p className="lp-rise mt-6 max-w-lg text-lg text-ink-2" style={{ animationDelay: "950ms" }}>
                    Projease gives your team one place to plan projects, assign tasks with due dates, and see what is on track, with email reminders when work is due.
                </p>

                <div className="lp-rise mt-9 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: "1100ms" }}>
                    <Link to={isSignedIn ? "/dashboard" : "/sign-up"} className="btn btn-primary btn-lg lp-shine group">
                        {isSignedIn ? "Open your dashboard" : "Create your workspace"}
                        <ArrowRightIcon className="size-5 transition-transform duration-300 group-hover:translate-x-1" />
                    </Link>
                    {isSignedIn
                        ? <a href="#product" className="btn btn-secondary btn-lg">See the product</a>
                        : <Link to="/sign-in" className="btn btn-secondary btn-lg">Sign in</Link>}
                </div>

                <ul className="lp-rise mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-3" style={{ animationDelay: "1250ms" }}>
                    {["Admin and member roles", "Email reminders", "Light and dark themes"].map((t) => (
                        <li key={t} className="flex items-center gap-1.5"><CheckIcon className="size-4 text-mint-ink" />{t}</li>
                    ))}
                </ul>
            </div>

            <div className="lp-rise" style={{ animationDelay: "500ms" }}>
                <Tilt><HeroDemo /></Tilt>
                <p className="mt-10 text-center text-xs text-ink-3 sm:mt-12">Interactive preview with sample data</p>
            </div>
        </div>
    </section>
);

/* ───────────────────────── Capability marquee ───────────────────────── */
const MARQUEE = ["Workspaces", "Projects", "Kanban board", "Tasks", "Bugs & features", "Priorities", "Due dates", "Calendar", "Analytics", "Activity log", "Task comments", "File attachments", "Search", "Notifications", "Email reminders", "Admin & member roles", "Dark mode"];

const Marquee = () => (
    <div className="lp-marquee-wrap relative overflow-hidden border-y border-line bg-surface py-5" aria-label="Capabilities">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-surface to-transparent" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-surface to-transparent" aria-hidden="true" />
        <div className="lp-marquee flex w-max gap-10">
            {[0, 1].map((copy) => (
                <ul key={copy} className="flex shrink-0 items-center gap-10" aria-hidden={copy === 1}>
                    {MARQUEE.map((m) => (
                        <li key={m} className="flex items-center gap-10 whitespace-nowrap font-display text-lg font-semibold text-ink-2">
                            {m}<span className="size-1.5 rounded-full bg-brand/60" />
                        </li>
                    ))}
                </ul>
            ))}
        </div>
    </div>
);

/* ───────────────────────── Three questions ───────────────────────── */
const QUESTIONS = [
    { q: "Who is doing it?", a: "Every task has one assignee, a type and a priority, so ownership is never a guess.", icon: UsersIcon, box: "bg-brand-soft text-iris-ink" },
    { q: "When is it due?", a: "Due dates feed a project calendar with upcoming and overdue tasks, and reminders go out by email.", icon: CalendarDaysIcon, box: "bg-coral/15 text-coral-ink" },
    { q: "How far along are we?", a: "Statuses, a progress setting and per-project analytics show where the work stands.", icon: ChartColumnIcon, box: "bg-mint/15 text-mint-ink" },
];

const Questions = () => (
    <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
        <Reveal><h2 className="max-w-2xl text-3xl font-bold sm:text-5xl">Work slips when nobody can answer three simple questions.</h2></Reveal>
        <Reveal delay={100}><p className="mt-4 max-w-2xl text-lg text-ink-2">Projease is built so every project answers them at a glance.</p></Reveal>
        <div className="mt-14 grid gap-5 md:grid-cols-3">
            {QUESTIONS.map(({ q, a, icon: Icon, box }, i) => (
                <Reveal key={q} delay={i * 130}>
                    <Spot className="group h-full p-7 hover:-translate-y-1 hover:shadow-xl hover:shadow-brand/10">
                        <div className="flex items-center justify-between">
                            <span className={cx("grid size-12 place-items-center rounded-2xl transition-transform duration-500 group-hover:rotate-6 group-hover:scale-110", box)}><Icon className="size-6" /></span>
                            <span className="font-display text-5xl font-bold text-ink/[.07]">0{i + 1}</span>
                        </div>
                        <h3 className="mt-6 text-xl font-bold">{q}</h3>
                        <p className="mt-2 text-ink-2">{a}</p>
                    </Spot>
                </Reveal>
            ))}
        </div>
    </section>
);

/* ───────────────────────── Product showcase (auto-playing tabs) ───────────────────────── */
const SHOW_TASKS = [
    { title: "Draft launch checklist", type: "TASK", priority: "HIGH", status: "IN_PROGRESS", who: "Amara O.", due: "Dec 12" },
    { title: "Fix redirect after sign-in", type: "BUG", priority: "HIGH", status: "TODO", who: "Tunde A.", due: "Dec 14" },
    { title: "Design the pricing page", type: "FEATURE", priority: "MEDIUM", status: "IN_PROGRESS", who: "Ngozi E.", due: "Dec 18" },
    { title: "Speed up the reports query", type: "IMPROVEMENT", priority: "LOW", status: "DONE", who: "Chidi N.", due: "Dec 9" },
    { title: "Write release notes", type: "OTHER", priority: "MEDIUM", status: "TODO", who: "Amara O.", due: "Dec 20" },
];

const TasksPanel = () => (
    <div className="p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap gap-2">
            {["Status", "Type", "Priority", "Assignee"].map((c) => <span key={c} className="rounded-lg border border-line px-2.5 py-1 text-xs text-ink-3">{c}</span>)}
        </div>
        <ul className="divide-y divide-line">
            {SHOW_TASKS.map((t, i) => {
                const type = TASK_TYPE[t.type];
                return (
                    <li key={t.title} className="lp-rowin grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 py-3 sm:grid-cols-[1.5fr_auto_auto_auto]" style={{ animationDelay: `${i * 90}ms` }}>
                        <p className="truncate text-sm font-semibold">{t.title}</p>
                        <Badge tone={type.tone} icon={type.icon} className="justify-self-end">{type.label}</Badge>
                        <div className="hidden sm:block"><Badge tone={PRIORITY[t.priority].tone}>{PRIORITY[t.priority].label}</Badge></div>
                        <div className="col-span-2 flex items-center gap-2 text-xs text-ink-3 sm:col-span-1">
                            <Badge tone={TASK_STATUS[t.status].tone} dot>{TASK_STATUS[t.status].label}</Badge>
                            <Avatar user={{ name: t.who }} size="size-5" /><span className="hidden lg:inline">{t.who} ·</span> {t.due}
                        </div>
                    </li>
                );
            })}
        </ul>
    </div>
);

const BOARD = [
    { label: "To do", tone: "bg-ink-3", cards: [["Fix redirect after sign-in", "BUG"], ["Write release notes", "OTHER"]] },
    { label: "In progress", tone: "bg-sun", cards: [["Draft launch checklist", "TASK"], ["Design the pricing page", "FEATURE"]] },
    { label: "Done", tone: "bg-mint", cards: [["Speed up the reports query", "IMPROVEMENT"]] },
];

const BoardPanel = () => (
    <div className="grid grid-cols-3 gap-2.5 p-3 sm:gap-3 sm:p-4">
        {BOARD.map((col, ci) => (
            <div key={col.label} className="rounded-xl bg-surface-2/70 p-2 sm:p-2.5">
                <p className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-bold sm:text-xs"><span className={cx("size-2 rounded-full", col.tone)} />{col.label}<span className="ml-auto text-ink-3">{col.cards.length}</span></p>
                <div className="space-y-2">
                    {col.cards.map(([title, type], i) => {
                        const t = TASK_TYPE[type];
                        return (
                            <div key={title} className="lp-rowin rounded-lg border border-line bg-surface p-2 shadow-sm sm:p-2.5" style={{ animationDelay: `${ci * 140 + i * 110}ms` }}>
                                <p className={cx("text-[11px] font-semibold leading-snug sm:text-xs", col.label === "Done" && "text-ink-3 line-through decoration-mint/70")}>{title}</p>
                                <div className="mt-1.5"><Badge tone={t.tone} icon={t.icon} className="!px-1.5 !text-[10px]">{t.label}</Badge></div>
                            </div>
                        );
                    })}
                </div>
            </div>
        ))}
    </div>
);

const CAL_DUE = { 4: "bg-brand text-on-brand", 9: "bg-coral text-white", 12: "bg-mint text-white", 17: "bg-sun text-ink", 23: "bg-brand text-on-brand", 26: "bg-coral text-white" };

const CalendarPanel = () => (
    <div className="grid gap-4 p-3 sm:p-4 md:grid-cols-[1.6fr_1fr]">
        <div>
            <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-semibold text-ink-3">{["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i}>{d}</span>)}</div>
            <div className="grid grid-cols-7 gap-1.5">
                {[0, 1, 2].map((b) => <span key={`b${b}`} />)}
                {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => (
                    <span key={d} className={cx("lp-cell grid aspect-square place-items-center rounded-lg text-xs", CAL_DUE[d] ? `${CAL_DUE[d]} font-bold` : "bg-surface-2 text-ink-3", d === 14 && "ring-2 ring-brand/60")} style={{ animationDelay: `${d * 16}ms` }}>{d}</span>
                ))}
            </div>
        </div>
        <div className="space-y-3">
            <div className="lp-panel rounded-xl bg-surface-2/70 p-3" style={{ animationDelay: "300ms" }}>
                <p className="mb-2 text-xs font-bold">Upcoming</p>
                {["Write release notes", "Design the pricing page"].map((t) => <p key={t} className="truncate border-t border-line py-1.5 text-xs text-ink-2 first:border-0">{t}</p>)}
            </div>
            <div className="lp-panel rounded-xl bg-coral/15 p-3" style={{ animationDelay: "450ms" }}>
                <p className="mb-1 text-xs font-bold text-coral-ink">Overdue (1)</p>
                <p className="truncate text-xs text-coral-ink">Fix redirect after sign-in</p>
            </div>
        </div>
    </div>
);

const DONUT = [["Task", 30, "var(--mint)"], ["Bug", 20, "var(--coral)"], ["Feature", 25, "var(--brand)"], ["Improvement", 15, "var(--sky)"], ["Other", 10, "var(--sun)"]];
const R = 34, C = 2 * Math.PI * R;

const AnalyticsPanel = () => {
    const rate = useCountUp(62, true);
    let offset = 0;
    return (
        <div className="space-y-4 p-3 sm:p-4">
            <div className="grid grid-cols-3 gap-3">
                {[["Completion", `${rate}%`, "bg-mint"], ["Active tasks", "5", "bg-sun"], ["Overdue", "2", "bg-coral"]].map(([l, v, c], i) => (
                    <div key={l} className="lp-panel relative overflow-hidden rounded-xl border border-line p-3" style={{ animationDelay: `${i * 100}ms` }}>
                        <p className="text-[11px] text-ink-3">{l}</p><p className="font-display text-2xl font-bold tabular-nums">{v}</p>
                        <span className={cx("absolute inset-x-0 bottom-0 h-1", c)} />
                    </div>
                ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-line p-3">
                    <p className="text-xs font-bold">Tasks by status</p>
                    <div className="mt-3 flex h-28 items-stretch gap-4">
                        {[["To do", 40, "bg-ink-3"], ["In progress", 66, "bg-sun"], ["Done", 92, "bg-mint"]].map(([l, h, c], i) => (
                            <div key={l} className="flex flex-1 flex-col">
                                <div className="flex flex-1 items-end"><div className={cx("lp-bar w-full rounded-t-lg", c)} style={{ height: `${h}%`, animationDelay: `${200 + i * 140}ms` }} /></div>
                                <span className="mt-1.5 text-center text-[10px] text-ink-3">{l}</span>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="rounded-xl border border-line p-3">
                    <p className="text-xs font-bold">Tasks by type</p>
                    <div className="mt-3 flex items-center gap-4">
                        <svg viewBox="0 0 100 100" className="size-24 shrink-0 -rotate-90">
                            <circle cx="50" cy="50" r={R} fill="none" stroke="var(--surface-2)" strokeWidth="14" />
                            {DONUT.map(([n, pct, color], i) => {
                                const len = (pct / 100) * C - 2;
                                const el = <circle key={n} className="lp-seg" cx="50" cy="50" r={R} fill="none" strokeWidth="14" style={{ stroke: color, strokeDasharray: `${len} ${C}`, strokeDashoffset: -offset, "--len": len, "--C": C, animationDelay: `${300 + i * 120}ms` }} />;
                                offset += (pct / 100) * C;
                                return el;
                            })}
                        </svg>
                        <ul className="space-y-1">{DONUT.map(([n, , color]) => <li key={n} className="flex items-center gap-2 text-[11px] text-ink-2"><span className="size-2 rounded-full" style={{ background: color }} />{n}</li>)}</ul>
                    </div>
                </div>
            </div>
        </div>
    );
};

const SHOW_TABS = [
    { key: "tasks", icon: ListChecksIcon, title: "Tasks, filtered your way", text: "Every task has a type, priority, status, assignee and due date. Filter the list by any of them.", panel: <TasksPanel />, window: "Website relaunch · Tasks" },
    { key: "board", icon: Columns3Icon, title: "A board you can drag across", text: "Move tasks between To do, In progress and Done by dragging them. Anyone on the project can follow along.", panel: <BoardPanel />, window: "Website relaunch · Board" },
    { key: "calendar", icon: CalendarDaysIcon, title: "The month at a glance", text: "Due dates land on a calendar, with upcoming and overdue tasks called out beside it.", panel: <CalendarPanel />, window: "Website relaunch · Calendar" },
    { key: "analytics", icon: ChartColumnIcon, title: "Know where a project stands", text: "Completion rate, plus tasks broken down by status and by type.", panel: <AnalyticsPanel />, window: "Website relaunch · Analytics" },
];
const ROTATE_MS = 6500;

const Showcase = () => {
    const reduced = useReducedMotion();
    const [ref, visible] = useInView({ once: false, threshold: 0.3, rootMargin: "0px" });
    const [tab, setTab] = useState(0);
    const [paused, setPaused] = useState(false);
    const [auto, setAuto] = useState(true);
    const running = auto && !paused && visible && !reduced;

    useEffect(() => {
        if (!running) return;
        const id = setTimeout(() => setTab((t) => (t + 1) % SHOW_TABS.length), ROTATE_MS);
        return () => clearTimeout(id);
    }, [running, tab]);

    const active = SHOW_TABS[tab];

    return (
        <section id="product" ref={ref} className="scroll-mt-16 border-y border-line bg-surface">
            <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
                <Reveal><h2 className="max-w-2xl text-3xl font-bold sm:text-5xl">One project, four ways to see it.</h2></Reveal>
                <Reveal delay={100}><p className="mt-4 max-w-2xl text-lg text-ink-2">Every project comes with a task list, a board, a calendar and analytics, all built from the same tasks.</p></Reveal>

                <div className="mt-12 grid items-start gap-8 lg:grid-cols-[0.8fr_1.2fr]" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
                    <Reveal variant="left">
                        <div role="tablist" aria-label="Project views" aria-orientation="vertical" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
                            {SHOW_TABS.map((t, i) => {
                                const on = i === tab;
                                return (
                                    <button key={t.key} role="tab" id={`show-tab-${t.key}`} aria-selected={on} aria-controls="show-panel"
                                        onClick={() => { setTab(i); setAuto(false); }}
                                        className={cx("relative min-w-[15rem] overflow-hidden rounded-2xl border p-4 text-left transition-all duration-300 lg:min-w-0", on ? "border-brand/50 bg-brand-soft/60 shadow-lg shadow-brand/10" : "border-line bg-surface hover:border-brand/30 hover:bg-surface-2/60")}>
                                        <span className="flex items-center gap-3">
                                            <span className={cx("grid size-10 shrink-0 place-items-center rounded-xl transition-colors duration-300", on ? "bg-brand text-on-brand" : "bg-surface-2 text-ink-3")}><t.icon className="size-5" /></span>
                                            <span className="font-display text-base font-bold">{t.title}</span>
                                        </span>
                                        <span className={cx("grid transition-[grid-template-rows,opacity] duration-300", on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                                            <span className="overflow-hidden"><span className="block pt-2 text-sm text-ink-2 lg:pl-[3.25rem]">{t.text}</span></span>
                                        </span>
                                        {on && running && <span key={`${tab}-timer`} className="lp-timer absolute inset-x-0 bottom-0 h-0.5 bg-brand" />}
                                    </button>
                                );
                            })}
                        </div>
                    </Reveal>

                    <Reveal variant="scale" delay={150}>
                        <Tilt>
                            <div role="tabpanel" id="show-panel" aria-labelledby={`show-tab-${active.key}`}>
                                <AppWindow title={active.window} label={`Preview of the ${active.key} view with sample data`} className="min-h-[22rem]">
                                    <div key={active.key} className="lp-panel">{active.panel}</div>
                                </AppWindow>
                            </div>
                        </Tilt>
                        <p className="mt-3 text-center text-xs text-ink-3">Sample data</p>
                    </Reveal>
                </div>
            </div>
        </section>
    );
};

/* ───────────────────────── Features ───────────────────────── */
const MiniCalendar = () => {
    const [ref, on] = useInView();
    const due = { 4: "bg-brand text-on-brand", 9: "bg-coral text-white", 12: "bg-mint text-white", 17: "bg-sun text-ink", 23: "bg-brand text-on-brand" };
    return (
        <div ref={ref} className="mt-5 grid grid-cols-7 gap-1.5 text-center text-[11px]" aria-hidden="true">
            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                <span key={d} className={cx("grid aspect-square place-items-center rounded-md", due[d] ? `${due[d]} font-bold` : "bg-surface-2 text-ink-3", on && "lp-cell")} style={{ animationDelay: `${d * 22}ms`, opacity: on ? undefined : 0 }}>{d}</span>
            ))}
        </div>
    );
};

const MiniChart = () => {
    const [ref, on] = useInView();
    return (
        <div ref={ref} className="mt-5 flex h-28 items-stretch gap-3" aria-hidden="true">
            {[["To do", 38, "bg-ink-3"], ["In progress", 62, "bg-sun"], ["Done", 88, "bg-mint"]].map(([l, h, c], i) => (
                <div key={l} className="flex flex-1 flex-col">
                    <div className="flex flex-1 items-end"><div className={cx("w-full rounded-t-lg", c, on && "lp-bar")} style={{ height: `${h}%`, animationDelay: `${i * 150}ms`, transform: on ? undefined : "scaleY(0)", transformOrigin: "bottom" }} /></div>
                    <span className="mt-1.5 text-center text-[10px] text-ink-3">{l}</span>
                </div>
            ))}
        </div>
    );
};

const FeatureCard = ({ icon: Icon, tone, title, children, className = "", delay = 0, extra }) => (
    <Reveal delay={delay} className={className}>
        <Spot className="h-full p-6">
            <span className={cx("grid size-11 place-items-center rounded-xl", tone)}><Icon className="size-5" /></span>
            <h3 className="mt-4 text-lg font-bold">{title}</h3>
            <p className="mt-1.5 text-ink-2">{children}</p>
            {extra}
        </Spot>
    </Reveal>
);

const Features = () => (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-24 sm:px-6">
        <Reveal><h2 className="max-w-2xl text-3xl font-bold sm:text-5xl">What you get inside every workspace</h2></Reveal>
        <Reveal delay={100}><p className="mt-4 max-w-2xl text-lg text-ink-2">Everything here is part of Projease today.</p></Reveal>

        <div className="mt-14 grid gap-5 md:grid-cols-6">
            <FeatureCard className="md:col-span-3" icon={FolderKanbanIcon} tone="bg-brand-soft text-iris-ink" title="Projects with real detail">
                Set a status (planning, active, on hold, completed or cancelled), a priority, start and end dates, a progress level and a project lead.
            </FeatureCard>
            <FeatureCard className="md:col-span-3" delay={120} icon={ListChecksIcon} tone="bg-coral/15 text-coral-ink" title="Tasks that say what they are"
                extra={<div className="mt-4 flex flex-wrap gap-2" aria-hidden="true">{Object.values(TASK_TYPE).map((t) => <Badge key={t.label} tone={t.tone} icon={t.icon}>{t.label}</Badge>)}</div>}>
                Mark each task as a task, bug, feature, improvement or other. Filter by status, type, priority or assignee, edit them, and delete several at once.
            </FeatureCard>
            <FeatureCard className="md:col-span-2" icon={CalendarDaysIcon} tone="bg-brand-soft text-iris-ink" title="A calendar for due dates" extra={<MiniCalendar />}>
                See what is due on any day, plus upcoming and overdue tasks.
            </FeatureCard>
            <FeatureCard className="md:col-span-2" delay={120} icon={ChartColumnIcon} tone="bg-mint/15 text-mint-ink" title="Analytics per project" extra={<MiniChart />}>
                Completion rate and breakdowns by status, type and priority.
            </FeatureCard>
            <div className="flex flex-col gap-5 md:col-span-2">
                <FeatureCard delay={240} icon={MessageCircleIcon} tone="bg-sun/25 text-sun-ink" title="Stay in the loop">Every task has its own comment thread and file attachments, every project an activity log, and in-app notifications tell you what changed.</FeatureCard>
                <FeatureCard delay={340} icon={BellRingIcon} tone="bg-coral/15 text-coral-ink" title="Email reminders">Assignees get an email when a task is assigned, and another on the due date if it is not done.</FeatureCard>
            </div>
            <FeatureCard className="md:col-span-3" icon={LayersIcon} tone="bg-brand-soft text-iris-ink" title="One workspace per team">
                Belong to several workspaces and switch between them from the sidebar. Search across projects, tasks and people with Ctrl K, and see your tasks and what is overdue on the dashboard.
            </FeatureCard>
            <FeatureCard className="md:col-span-3" delay={120} icon={UserPlusIcon} tone="bg-mint/15 text-mint-ink" title="Invite people by email">
                Admins invite teammates as members or admins from the Team page. Light and dark themes are built in.
            </FeatureCard>
        </div>
    </section>
);

/* ───────────────────────── How it works ───────────────────────── */
const STEPS = [
    { t: "Create a workspace", d: "Sign up, then name the workspace for your team. You start as its admin." },
    { t: "Invite your teammates", d: "Send invitations by email as members or admins." },
    { t: "Set up a project", d: "Add its dates, priority and status, and choose a project lead and members." },
    { t: "Assign tasks and follow along", d: "Give each task an owner and a due date, then watch the calendar, analytics and dashboard." },
];

const HowItWorks = () => {
    const [ref, inView] = useInView({ threshold: 0.25 });
    return (
        <section id="how-it-works" className="scroll-mt-16 border-y border-line bg-surface">
            <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
                <Reveal><h2 className="max-w-2xl text-3xl font-bold sm:text-5xl">From sign-up to a running project in four steps</h2></Reveal>

                <ol ref={ref} className={cx("relative mt-16 grid gap-10 md:grid-cols-4 md:gap-6", inView && "is-in")}>
                    {/* connector: vertical on phones, horizontal from md up */}
                    <span className="absolute bottom-5 left-5 top-5 w-px bg-line md:hidden" aria-hidden="true"><span className="lp-line-v block size-full bg-brand" /></span>
                    <span className="absolute left-5 right-5 top-5 hidden h-px bg-line md:block" aria-hidden="true"><span className="lp-line block size-full bg-gradient-to-r from-brand via-coral to-mint" /></span>

                    {STEPS.map((s, i) => (
                        <Reveal as="li" key={s.t} delay={i * 260} className="relative pl-16 md:pl-0">
                            <span className="absolute left-0 top-0 md:static md:block">
                                <span className="relative grid size-10 place-items-center rounded-full bg-brand font-display text-lg font-bold text-on-brand ring-8 ring-surface">
                                    {inView && <span className="lp-ring absolute inset-0 rounded-full bg-brand" style={{ animationDelay: `${i * 260 + 600}ms`, animationIterationCount: 2 }} aria-hidden="true" />}
                                    <span className="relative">{i + 1}</span>
                                </span>
                            </span>
                            <h3 className="text-lg font-bold md:mt-6">{s.t}</h3>
                            <p className="mt-1.5 text-ink-2">{s.d}</p>
                        </Reveal>
                    ))}
                </ol>
            </div>
        </section>
    );
};

/* ───────────────────────── Roles ───────────────────────── */
const ROLES = [
    { who: "Workspace admins", tone: "iris", can: ["Create projects", "Invite people to the workspace", "Edit or delete any project"] },
    { who: "Project leads", tone: "coral", can: ["Create, edit and delete tasks", "Move tasks across the board", "Add and remove project members"] },
    { who: "Everyone on a project", tone: "mint", can: ["See tasks, board, calendar and analytics", "Get assigned tasks, notifications and email reminders", "Comment on tasks and follow the activity log"] },
];

const Roles = () => (
    <section id="roles" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-24 sm:px-6">
        <Reveal><h2 className="max-w-2xl text-3xl font-bold sm:text-5xl">Clear roles, so people know what they can change</h2></Reveal>
        <div className="mt-14 grid gap-5 md:grid-cols-3">
            {ROLES.map((r, i) => (
                <Reveal key={r.who} delay={i * 130}>
                    <Spot className="h-full p-6">
                        <Badge tone={r.tone}>{r.who}</Badge>
                        <ul className="mt-5 space-y-3">
                            {r.can.map((c, j) => (
                                <Reveal as="li" key={c} variant="left" delay={i * 130 + 250 + j * 120} className="flex items-start gap-2.5 text-ink-2">
                                    <CheckIcon className="mt-0.5 size-4 shrink-0 text-mint-ink" />{c}
                                </Reveal>
                            ))}
                        </ul>
                    </Spot>
                </Reveal>
            ))}
        </div>
    </section>
);

/* ───────────────────────── Pricing (only when billing is on) ───────────────────────── */
const PriceToggle = ({ label, value, onChange, options }) => (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl border border-line bg-surface-2 p-1">
        {options.map((o) => (
            <button key={o.value} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
                className={cx("rounded-lg px-4 py-2 text-sm font-semibold transition-all duration-300", value === o.value ? "bg-surface text-ink shadow-sm" : "text-ink-3 hover:text-ink")}>{o.label}</button>
        ))}
    </div>
);

const Pricing = ({ pricing, isSignedIn }) => {
    const [interval, setInterval] = useState("MONTHLY");
    const [currency, setCurrency] = useState(pricing.defaultCurrency);
    const pro = pricing.plans.find((p) => p.key === "PRO");
    const saving = annualSaving(pro.prices, currency);
    const cta = isSignedIn ? "/billing" : "/sign-up";

    const featureList = (plan) => [
        plan.limits.maxProjects === null ? "Unlimited projects" : `Up to ${plan.limits.maxProjects} projects`,
        plan.limits.maxMembersPerProject === null ? "Unlimited members per project" : `Up to ${plan.limits.maxMembersPerProject} members per project`,
        plan.limits.attachments ? `File attachments: ${plan.limits.maxFileMB} MB per file, ${plan.limits.storageGB} GB storage` : null,
        "Tasks, board, calendar, analytics and activity log",
        "Email reminders and in-app notifications",
    ].filter(Boolean);

    return (
        <section id="pricing" className="scroll-mt-16 border-t border-line bg-surface">
            <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
                <Reveal><h2 className="max-w-2xl text-3xl font-bold sm:text-5xl">Simple pricing for your workspace</h2></Reveal>
                <Reveal delay={100}><p className="mt-4 max-w-2xl text-lg text-ink-2">One price per workspace, not per person. Start free and upgrade when your team outgrows it.</p></Reveal>

                <Reveal delay={150} className="mt-10 flex flex-wrap items-center gap-3">
                    <PriceToggle label="Billing period" value={interval} onChange={setInterval} options={Object.entries(pricing.intervals).map(([value, v]) => ({ value, label: v.label }))} />
                    <PriceToggle label="Currency" value={currency} onChange={setCurrency} options={pricing.currencies.map((c) => ({ value: c, label: c === "NGN" ? "₦ Naira" : "$ USD" }))} />
                </Reveal>

                <div className="mt-8 grid gap-5 md:grid-cols-2">
                    {pricing.plans.map((plan, i) => {
                        const isPro = plan.key === "PRO";
                        return (
                            <Reveal key={plan.key} delay={i * 130}>
                                <Spot className={cx("flex h-full flex-col p-7", isPro && "!border-brand ring-2 ring-brand/20")}>
                                    <div className="flex items-center justify-between"><h3 className="text-xl font-bold">{plan.name}</h3>{isPro && <Badge tone="iris">Recommended for teams</Badge>}</div>
                                    <p className="mt-1 text-sm text-ink-3">{plan.tagline}</p>
                                    <p className="mt-6 font-display text-5xl font-bold tracking-tight tabular-nums">
                                        {formatMoney(isPro ? plan.prices[interval][currency] : 0, currency)}
                                        <span className="ml-2 text-base font-medium text-ink-3">{isPro ? (interval === "ANNUAL" ? "/ year" : "/ month") : "forever"}</span>
                                    </p>
                                    <p className="mt-1 h-5 text-sm font-semibold text-mint-ink">{isPro && interval === "ANNUAL" && saving ? `Save ${formatMoney(saving.amount, currency)} (${saving.monthsFree} months free)` : ""}</p>
                                    <ul className="mt-5 flex-1 space-y-3 text-ink-2">
                                        {featureList(plan).map((t) => <li key={t} className="flex items-start gap-2.5"><CheckIcon className="mt-0.5 size-4 shrink-0 text-mint-ink" />{t}</li>)}
                                    </ul>
                                    <Link to={cta} className={cx("btn btn-lg mt-8 w-full", isPro ? "btn-primary lp-shine" : "btn-secondary")}>{isPro ? (isSignedIn ? "Go to Billing" : "Get started, upgrade anytime") : (isSignedIn ? "Open dashboard" : "Start free")}</Link>
                                </Spot>
                            </Reveal>
                        );
                    })}
                </div>
                <p className="mt-6 text-sm text-ink-3">Pro is paid for one period at a time through Flutterwave (card, bank transfer and more). It does not renew automatically.</p>
            </div>
        </section>
    );
};

/* ───────────────────────── Closing CTA + footer ───────────────────────── */
const FinalCta = ({ isSignedIn }) => (
    <section className="px-4 pb-24 sm:px-6">
        <Reveal variant="scale">
            <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-side px-6 py-20 text-center text-white sm:px-12">
                <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                    <div className="lp-blob-a absolute -left-24 -top-24 size-80 rounded-full bg-brand/55 blur-3xl" />
                    <div className="lp-blob-b absolute -bottom-28 -right-16 size-80 rounded-full bg-coral/35 blur-3xl" />
                    <div className="lp-blob-a absolute left-1/2 top-1/2 size-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mint/15 blur-3xl" />
                </div>
                <div className="relative">
                    <h2 className="mx-auto max-w-2xl text-3xl font-bold sm:text-5xl">Give your next project a home.</h2>
                    <p className="mx-auto mt-4 max-w-xl text-lg text-white/75">Create a workspace, add a project and assign the first task today.</p>
                    <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
                        <Link to={isSignedIn ? "/dashboard" : "/sign-up"} className="btn btn-lg lp-shine group bg-white text-ink hover:bg-white/90">
                            {isSignedIn ? "Open your dashboard" : "Create your workspace"}
                            <ArrowRightIcon className="size-5 transition-transform duration-300 group-hover:translate-x-1" />
                        </Link>
                        {!isSignedIn && <Link to="/sign-in" className="btn btn-lg border border-white/25 text-white hover:bg-white/10">Sign in</Link>}
                    </div>
                </div>
            </div>
        </Reveal>
    </section>
);

const Footer = ({ isSignedIn, pricing }) => (
    <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6 md:flex-row md:items-start md:justify-between">
            <div className="max-w-xs">
                <Logo />
                <p className="mt-3 text-sm text-ink-3">Projects, tasks and deadlines in one workspace.</p>
            </div>
            <div className="flex gap-16 text-sm">
                <div>
                    <p className="mb-3 font-semibold">Product</p>
                    <ul className="space-y-2 text-ink-2">{navFor(pricing).map((n) => <li key={n.href}><a className="transition-colors hover:text-brand" href={n.href}>{n.label}</a></li>)}</ul>
                </div>
                <div>
                    <p className="mb-3 font-semibold">Account</p>
                    <ul className="space-y-2 text-ink-2">
                        {isSignedIn
                            ? <li><Link className="transition-colors hover:text-brand" to="/dashboard">Dashboard</Link></li>
                            : <><li><Link className="transition-colors hover:text-brand" to="/sign-in">Sign in</Link></li><li><Link className="transition-colors hover:text-brand" to="/sign-up">Create account</Link></li></>}
                    </ul>
                </div>
            </div>
        </div>
        <div className="border-t border-line py-5 text-center text-xs text-ink-3">© {new Date().getFullYear()} Projease. All rights reserved.</div>
    </footer>
);

export default function Landing() {
    const { isSignedIn } = useAuth();
    const pricing = usePublicPricing();
    return (
        <div className="min-h-screen overflow-x-clip bg-canvas">
            <style>{CSS}</style>
            <a href="#product" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">Skip to content</a>
            <Header isSignedIn={isSignedIn} pricing={pricing} />
            <main>
                <Hero isSignedIn={isSignedIn} />
                <Marquee />
                <Questions />
                <Showcase />
                <Features />
                <HowItWorks />
                <Roles />
                {pricing && <Pricing pricing={pricing} isSignedIn={isSignedIn} />}
                <FinalCta isSignedIn={isSignedIn} />
            </main>
            <Footer isSignedIn={isSignedIn} pricing={pricing} />
        </div>
    );
}
