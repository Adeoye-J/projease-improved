import { useCallback, useEffect, useState } from "react";
import { useStableGetToken } from "../lib/hooks";
import { formatDistanceToNow } from "date-fns";
import { ActivityIcon, RefreshCwIcon } from "lucide-react";
import api, { authHeaders, errorMessage } from "../configs/api";
import { Avatar, EmptyState, Skeleton, cx } from "./ui";

const REFRESH_MS = 20000;

const ProjectActivity = ({ projectId }) => {
    const getToken = useStableGetToken();
    const [activities, setActivities] = useState(null);
    const [error, setError] = useState("");
    const [refreshing, setRefreshing] = useState(false);

    const load = useCallback(async () => {
        try {
            const { data } = await api.get(`/api/projects/${projectId}/activity`, await authHeaders(getToken));
            setActivities(data.activities);
            setError("");
        } catch (e) {
            setError(errorMessage(e));
        }
    }, [projectId, getToken]);

    // Load on open, then keep fresh while the tab is visible
    useEffect(() => {
        load();
        const id = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
        return () => clearInterval(id);
    }, [load]);

    const refresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

    if (activities === null && !error) {
        return <div className="card space-y-4 p-5">{[0, 1, 2, 3].map((i) => <div key={i} className="flex gap-3"><Skeleton className="size-8 rounded-full" /><Skeleton className="h-8 flex-1" /></div>)}</div>;
    }
    if (error && activities === null) {
        return <div className="card"><EmptyState icon={ActivityIcon} tone="coral" title="Couldn't load activity" description={error} action={<button onClick={refresh} className="btn btn-secondary">Try again</button>} /></div>;
    }

    return (
        <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <h2 className="flex items-center gap-2 text-base font-bold"><ActivityIcon className="size-4 text-ink-3" /> Activity</h2>
                <button onClick={refresh} className="btn btn-ghost btn-sm" aria-label="Refresh activity"><RefreshCwIcon className={cx("size-4", refreshing && "animate-spin")} /> Refresh</button>
            </div>
            {activities.length === 0 ? (
                <EmptyState icon={ActivityIcon} title="No activity yet" description="Changes to tasks, members and project details will show up here." />
            ) : (
                <ol className="relative px-5 py-4">
                    <span className="absolute bottom-6 left-[2.15rem] top-6 w-px bg-line" aria-hidden="true" />
                    {activities.map((a) => (
                        <li key={a.id} className="relative flex gap-3 py-2.5">
                            <Avatar user={a.user} size="size-8" className="relative z-10 ring-4 ring-surface" />
                            <div className="min-w-0 flex-1 pt-0.5">
                                <p className="text-sm text-ink-2"><span className="font-semibold text-ink">{a.user?.name || "Someone"}</span> {a.message}</p>
                                <time dateTime={a.createdAt} className="text-xs text-ink-3">{formatDistanceToNow(new Date(a.createdAt), { addSuffix: true })}</time>
                            </div>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
};

export default ProjectActivity;
