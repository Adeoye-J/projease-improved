import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useStableGetToken } from "../lib/hooks";
import { formatDistanceToNow } from "date-fns";
import { BellIcon, CheckCheckIcon } from "lucide-react";
import api, { authHeaders } from "../configs/api";
import { fetchWorkspaces } from "../features/workspaceSlice";
import { cx } from "./ui";

const POLL_MS = 30000;

// In-app notifications. Polls while the tab is visible. When something new arrives the workspace data
// is refreshed too, so what the notification talks about (a new task, a changed status) is already on screen.
const NotificationBell = () => {
    const getToken = useStableGetToken();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const [items, setItems] = useState([]);
    const [unread, setUnread] = useState(0);
    const [open, setOpen] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const rootRef = useRef(null);
    const lastUnread = useRef(null);

    const load = useCallback(async () => {
        try {
            const { data } = await api.get("/api/notifications", await authHeaders(getToken));
            setItems(data.notifications);
            setUnread(data.unreadCount);
            if (lastUnread.current !== null && data.unreadCount > lastUnread.current) dispatch(fetchWorkspaces({ getToken }));
            lastUnread.current = data.unreadCount;
        } catch (error) {
            console.error("Could not load notifications", error);
        } finally {
            setLoaded(true);
        }
    }, [getToken, dispatch]);

    useEffect(() => {
        load();
        const id = setInterval(() => { if (!document.hidden) load(); }, POLL_MS);
        return () => clearInterval(id);
    }, [load]);

    useEffect(() => {
        if (!open) return;
        const onPointer = (e) => { if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false); };
        const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
        document.addEventListener("mousedown", onPointer);
        document.addEventListener("keydown", onKey);
        return () => { document.removeEventListener("mousedown", onPointer); document.removeEventListener("keydown", onKey); };
    }, [open]);

    const markRead = async (body) => {
        try {
            await api.post("/api/notifications/read", body, await authHeaders(getToken));
        } catch (error) {
            console.error("Could not mark notifications read", error);
        }
    };

    const markAll = async () => {
        setItems((prev) => prev.map((n) => ({ ...n, read: true })));
        setUnread(0); lastUnread.current = 0;
        await markRead({ all: true });
    };

    const openItem = async (n) => {
        setOpen(false);
        if (!n.read) {
            setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
            setUnread((u) => Math.max(0, u - 1)); lastUnread.current = Math.max(0, (lastUnread.current ?? 1) - 1);
            markRead({ ids: [n.id] });
        }
        if (n.link) navigate(n.link);
    };

    return (
        <div className="relative" ref={rootRef}>
            <button onClick={() => setOpen((o) => !o)} className="btn btn-secondary relative !p-2" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} aria-haspopup="true" aria-expanded={open}>
                <BellIcon className="size-4" />
                {unread > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 grid min-w-[1.15rem] place-items-center rounded-full bg-coral px-1 text-[10px] font-bold leading-[1.15rem] text-white ring-2 ring-surface">{unread > 9 ? "9+" : unread}</span>
                )}
            </button>

            {open && (
                <div className="anim-pop card fixed inset-x-3 top-[4.25rem] z-50 overflow-hidden shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[24rem]">
                    <div className="flex items-center justify-between border-b border-line px-4 py-3">
                        <h2 className="font-display text-sm font-bold">Notifications</h2>
                        <button onClick={markAll} disabled={unread === 0} className="btn btn-ghost btn-sm"><CheckCheckIcon className="size-4" /> Mark all read</button>
                    </div>
                    <div className="max-h-[60vh] overflow-y-auto">
                        {!loaded ? (
                            <p className="px-4 py-10 text-center text-sm text-ink-3">Loading…</p>
                        ) : items.length === 0 ? (
                            <div className="px-4 py-10 text-center"><BellIcon className="mx-auto size-8 text-ink-3" /><p className="mt-2 text-sm font-semibold">You're all caught up</p><p className="text-xs text-ink-3">Assignments, comments and project changes show up here.</p></div>
                        ) : (
                            <ul className="divide-y divide-line">
                                {items.map((n) => (
                                    <li key={n.id}>
                                        <button onClick={() => openItem(n)} className={cx("flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2", !n.read && "bg-brand-soft/40")}>
                                            <span className={cx("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-brand")} aria-label={n.read ? undefined : "Unread"} />
                                            <span className="min-w-0">
                                                <span className="block text-sm">{n.message}</span>
                                                <time dateTime={n.createdAt} className="text-xs text-ink-3">{formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}</time>
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default NotificationBell;
