import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { FolderKanbanIcon, ListChecksIcon, SearchIcon, UsersIcon } from "lucide-react";
import { PROJECT_STATUS, TASK_STATUS } from "../lib/constants";
import { Avatar, cx } from "./ui";

const PER_GROUP = 6;

// Search everything in the current workspace that's already loaded: projects, tasks and people.
// Opens with Ctrl/Cmd+K (see Navbar); arrow keys + Enter to pick, Esc to close.
const SearchPalette = ({ open, onClose }) => {
    const listId = useId();
    const navigate = useNavigate();
    const inputRef = useRef(null);
    const workspace = useSelector((s) => s.workspace.currentWorkspace);
    const [query, setQuery] = useState("");
    const [active, setActive] = useState(0);

    useEffect(() => {
        if (!open) return;
        setQuery(""); setActive(0);
        const t = setTimeout(() => inputRef.current?.focus(), 20);
        const { overflow } = document.body.style;
        document.body.style.overflow = "hidden";
        return () => { clearTimeout(t); document.body.style.overflow = overflow; };
    }, [open]);

    const groups = useMemo(() => {
        const q = query.trim().toLowerCase();
        const projects = workspace?.projects ?? [];
        const match = (...fields) => !q || fields.some((f) => f?.toLowerCase().includes(q));
        // Title matches first, then everything else; ties keep their existing (recency) order
        const rank = (title) => (q && title?.toLowerCase().includes(q) ? 0 : 1);

        const projectItems = projects.filter((p) => match(p.name, p.description)).sort((a, b) => rank(a.name) - rank(b.name)).slice(0, PER_GROUP).map((p) => ({
            key: `p-${p.id}`, title: p.name, meta: PROJECT_STATUS[p.status]?.label, icon: FolderKanbanIcon, to: `/projectsDetail?id=${p.id}&tab=tasks`,
        }));
        const taskItems = projects
            .flatMap((p) => p.tasks.map((t) => ({ ...t, projectName: p.name })))
            .filter((t) => match(t.title, t.description, t.projectName))
            .sort((a, b) => rank(a.title) - rank(b.title) || new Date(b.updatedAt) - new Date(a.updatedAt))
            .slice(0, PER_GROUP)
            .map((t) => ({ key: `t-${t.id}`, title: t.title, meta: `${t.projectName} · ${TASK_STATUS[t.status]?.label}`, icon: ListChecksIcon, to: `/taskDetails?projectId=${t.projectId}&taskId=${t.id}` }));
        const peopleItems = q ? (workspace?.members ?? []).filter((m) => match(m.user?.name, m.user?.email)).slice(0, PER_GROUP).map((m) => ({
            key: `u-${m.id}`, title: m.user.name || m.user.email, meta: m.user.email, icon: UsersIcon, user: m.user, to: "/team",
        })) : [];

        return [
            { label: q ? "Projects" : "Projects", items: projectItems },
            { label: q ? "Tasks" : "Recently updated tasks", items: taskItems },
            { label: "People", items: peopleItems },
        ].filter((g) => g.items.length);
    }, [query, workspace]);

    const flat = groups.flatMap((g) => g.items);
    const safeActive = Math.min(active, Math.max(flat.length - 1, 0));

    const go = (item) => { if (item) { onClose(); navigate(item.to); } };
    const onKeyDown = (e) => {
        if (e.key === "Escape") onClose();
        else if (e.key === "ArrowDown") { e.preventDefault(); setActive((safeActive + 1) % Math.max(flat.length, 1)); }
        else if (e.key === "ArrowUp") { e.preventDefault(); setActive((safeActive - 1 + flat.length) % Math.max(flat.length, 1)); }
        else if (e.key === "Enter") { e.preventDefault(); go(flat[safeActive]); }
    };

    useEffect(() => { document.getElementById(`${listId}-${safeActive}`)?.scrollIntoView({ block: "nearest" }); }, [safeActive, listId]);

    if (!open) return null;
    let index = -1;

    // Rendered in <body> so no ancestor (header, sidebar) can clip it or change its stacking
    return createPortal(
        <div className="anim-fade fixed inset-0 z-[70] flex items-start justify-center bg-ink/45 p-4 pt-[10vh] backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div role="dialog" aria-modal="true" aria-label="Search" className="anim-pop card w-full max-w-xl overflow-hidden shadow-2xl">
                <div className="flex items-center gap-3 border-b border-line px-4">
                    <SearchIcon className="size-5 shrink-0 text-ink-3" />
                    <input
                        ref={inputRef} value={query} onChange={(e) => { setQuery(e.target.value); setActive(0); }} onKeyDown={onKeyDown}
                        role="combobox" aria-expanded="true" aria-controls={listId} aria-activedescendant={flat.length ? `${listId}-${safeActive}` : undefined} aria-label="Search projects, tasks and people"
                        placeholder="Search projects, tasks and people…" className="h-14 w-full bg-transparent text-base outline-none placeholder:text-ink-3"
                    />
                    <kbd className="hidden rounded-md border border-line px-1.5 py-0.5 text-[11px] font-semibold text-ink-3 sm:block">Esc</kbd>
                </div>

                <div id={listId} role="listbox" className="max-h-[55vh] overflow-y-auto p-2">
                    {flat.length === 0 ? (
                        <p className="px-4 py-10 text-center text-sm text-ink-3">{query ? <>Nothing matches “{query}”.</> : "Nothing to show yet."}</p>
                    ) : groups.map((g) => (
                        <div key={g.label} className="mb-1">
                            <p className="px-3 pb-1 pt-2 text-xs font-semibold text-ink-3">{g.label}</p>
                            {g.items.map((item) => {
                                index += 1;
                                const i = index;
                                return (
                                    <button key={item.key} id={`${listId}-${i}`} role="option" aria-selected={i === safeActive} onMouseEnter={() => setActive(i)} onClick={() => go(item)}
                                        className={cx("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left", i === safeActive ? "bg-brand-soft" : "hover:bg-surface-2")}>
                                        {item.user ? <Avatar user={item.user} size="size-7" /> : <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink-3"><item.icon className="size-4" /></span>}
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-semibold">{item.title}</span>
                                            {item.meta && <span className="block truncate text-xs text-ink-3">{item.meta}</span>}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    ))}
                </div>
                <div className="flex items-center gap-4 border-t border-line px-4 py-2.5 text-[11px] text-ink-3">
                    <span><kbd className="font-semibold">↑↓</kbd> to move</span><span><kbd className="font-semibold">Enter</kbd> to open</span>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default SearchPalette;
