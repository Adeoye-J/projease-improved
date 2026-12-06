import toast from "react-hot-toast";
import { useSelector } from "react-redux";
import { useAuth } from "@clerk/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeftIcon, CalendarIcon, FolderIcon, MessageCircle, PencilIcon, SendIcon, SearchXIcon } from "lucide-react";
import api, { authHeaders, errorMessage } from "../configs/api";
import { PRIORITY, PROJECT_STATUS, TASK_STATUS, TASK_TYPE } from "../lib/constants";
import { formatDate, formatTimestamp, isOverdue } from "../lib/dates";
import { Avatar, Badge, EmptyState, ProgressBar, Spinner, cx } from "../components/ui";
import EditTaskDialog from "../components/EditTaskDialog";
import TaskAttachments from "../components/TaskAttachments";
import { usePermissions, useStableGetToken } from "../lib/hooks";

const POLL_MS = 10000;

const TaskDetails = () => {
    const [searchParams] = useSearchParams();
    const projectId = searchParams.get("projectId");
    const taskId = searchParams.get("taskId");

    const { userId } = useAuth();
    const getToken = useStableGetToken();
    const currentWorkspace = useSelector((state) => state.workspace.currentWorkspace);

    const { project, task } = useMemo(() => {
        const project = currentWorkspace?.projects.find((p) => p.id === projectId) ?? null;
        return { project, task: project?.tasks.find((t) => t.id === taskId) ?? null };
    }, [currentWorkspace, projectId, taskId]);

    const { isLead } = usePermissions();
    const [editing, setEditing] = useState(false);
    const [comments, setComments] = useState([]);
    const [commentsLoading, setCommentsLoading] = useState(true);
    const [newComment, setNewComment] = useState("");
    const [isPosting, setIsPosting] = useState(false);
    const listRef = useRef(null);
    const hasTask = Boolean(task);

    const fetchComments = useCallback(async () => {
        const { data } = await api.get(`/api/comments/${taskId}`, await authHeaders(getToken));
        return data.comments;
    }, [taskId, getToken]);

    // Load comments, then refresh every 10s while the page is open
    useEffect(() => {
        if (!taskId || !hasTask) return;
        let cancelled = false;
        const load = async (initial) => {
            try {
                const latest = await fetchComments();
                if (!cancelled) setComments(latest);
            } catch (error) {
                if (initial && !cancelled) toast.error(errorMessage(error));
                console.error(error);
            } finally {
                if (initial && !cancelled) setCommentsLoading(false);
            }
        };
        setCommentsLoading(true);
        load(true);
        const interval = setInterval(() => load(false), POLL_MS);
        return () => { cancelled = true; clearInterval(interval); };
    }, [taskId, hasTask, fetchComments]);

    useEffect(() => {
        const el = listRef.current;
        if (el) el.scrollTop = el.scrollHeight;
    }, [comments.length]);

    const handleAddComment = async (e) => {
        e.preventDefault();
        const content = newComment.trim();
        if (!content) return;

        setIsPosting(true);
        try {
            const { data } = await api.post("/api/comments", { taskId, content }, await authHeaders(getToken));
            // The periodic refresh may already have delivered it
            setComments((prev) => (prev.some((c) => c.id === data.comment.id) ? prev : [...prev, data.comment]));
            setNewComment("");
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setIsPosting(false);
        }
    };

    if (!task) {
        return (
            <div className="card mx-auto mt-10 max-w-lg">
                <EmptyState icon={SearchXIcon} tone="coral" title="Task not found" description="It may have been deleted, or it belongs to a different workspace."
                    action={<Link to="/projects" className="btn btn-primary">Back to projects</Link>} />
            </div>
        );
    }

    const type = TASK_TYPE[task.type] ?? TASK_TYPE.TASK;
    const status = TASK_STATUS[task.status] ?? TASK_STATUS.TODO;
    const projectStatus = PROJECT_STATUS[project.status] ?? PROJECT_STATUS.PLANNING;
    const overdue = isOverdue(task);

    return (
        <div className="space-y-5">
            <Link to={`/projectsDetail?id=${project.id}&tab=tasks`} className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-3 hover:text-ink"><ArrowLeftIcon className="size-4" /> Back to {project.name}</Link>

            <div className="flex flex-col-reverse gap-6 lg:flex-row">
                {/* Discussion */}
                <section className="card flex min-w-0 flex-col p-5 lg:h-[78vh] lg:w-3/5">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-bold"><MessageCircle className="size-5 text-ink-3" /> Discussion <span className="text-sm font-medium text-ink-3">({comments.length})</span></h2>

                    <div ref={listRef} className="min-h-40 flex-1 space-y-3 overflow-y-auto pr-1" aria-live="polite">
                        {commentsLoading ? (
                            <div className="grid h-full place-items-center py-10"><Spinner /></div>
                        ) : comments.length === 0 ? (
                            <p className="grid h-full place-items-center py-10 text-center text-sm text-ink-3">No comments yet. Start the conversation.</p>
                        ) : comments.map((comment) => {
                            const mine = comment.userId === userId;
                            return (
                                <div key={comment.id} className={cx("max-w-[88%] rounded-2xl p-3.5 sm:max-w-[80%]", mine ? "ml-auto rounded-br-md bg-brand-soft" : "mr-auto rounded-bl-md bg-surface-2")}>
                                    <div className="mb-1 flex items-center gap-2 text-xs text-ink-3">
                                        <Avatar user={comment.user} size="size-5" />
                                        <span className="font-semibold text-ink">{mine ? "You" : comment.user?.name}</span>
                                        <span>{formatTimestamp(comment.createdAt, "dd MMM, HH:mm")}</span>
                                    </div>
                                    <p className="whitespace-pre-wrap break-words text-sm">{comment.content}</p>
                                </div>
                            );
                        })}
                    </div>

                    <form onSubmit={handleAddComment} className="mt-4 flex items-end gap-2 border-t border-line pt-4">
                        <textarea
                            aria-label="Write a comment"
                            value={newComment}
                            onChange={(e) => setNewComment(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleAddComment(e); }}
                            placeholder="Write a comment…"
                            maxLength={5000}
                            rows={2}
                            className="input flex-1"
                        />
                        <button type="submit" disabled={isPosting || !newComment.trim()} className="btn btn-primary !h-10 shrink-0">
                            <SendIcon className="size-4" /><span className="hidden sm:inline">{isPosting ? "Posting…" : "Post"}</span>
                        </button>
                    </form>
                </section>

                {/* Task + project info */}
                <div className="min-w-0 space-y-5 lg:w-2/5">
                    <section className="card p-5">
                        <div className="flex items-start justify-between gap-3">
                            <h1 className="text-[1.5rem] font-bold">{task.title}</h1>
                            {isLead(project) && <button onClick={() => setEditing(true)} className="btn btn-secondary btn-sm shrink-0"><PencilIcon className="size-3.5" /> Edit</button>}
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <Badge tone={status.tone} dot>{status.label}</Badge>
                            <Badge tone={type.tone} icon={type.icon}>{type.label}</Badge>
                            <Badge tone={PRIORITY[task.priority]?.tone}>{PRIORITY[task.priority]?.label} priority</Badge>
                        </div>
                        {task.description && <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-ink-2">{task.description}</p>}

                        <dl className="mt-5 grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="mb-1 text-xs font-semibold text-ink-3">Assignee</dt>
                                <dd className="flex items-center gap-2 font-medium"><Avatar user={task.assignee} size="size-6" />{task.assignee?.name || "Unassigned"}</dd>
                            </div>
                            <div>
                                <dt className="mb-1 text-xs font-semibold text-ink-3">Due date</dt>
                                <dd className={cx("flex items-center gap-2 font-medium", overdue && "text-coral-ink")}><CalendarIcon className="size-4" />{formatDate(task.due_date)}{overdue && " · overdue"}</dd>
                            </div>
                        </dl>
                    </section>

                    <TaskAttachments key={task.id} task={task} project={project} />

                    <section className="card p-5">
                        <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><FolderIcon className="size-4 text-ink-3" /> Project</h2>
                        <Link to={`/projectsDetail?id=${project.id}&tab=tasks`} className="font-display text-lg font-bold text-iris-ink hover:underline">{project.name}</Link>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <Badge tone={projectStatus.tone} dot>{projectStatus.label}</Badge>
                            <Badge tone={PRIORITY[project.priority]?.tone}>{PRIORITY[project.priority]?.label} priority</Badge>
                        </div>
                        <div className="mt-4">
                            <div className="mb-1.5 flex justify-between text-xs"><span className="text-ink-3">Progress</span><span className="font-semibold">{project.progress || 0}%</span></div>
                            <ProgressBar value={project.progress} />
                        </div>
                        {project.start_date && <p className="mt-3 text-xs text-ink-3">Started {formatDate(project.start_date)}</p>}
                    </section>
                </div>
            </div>
            {editing && <EditTaskDialog key={task.id} task={task} onClose={() => setEditing(false)} />}
        </div>
    );
};

export default TaskDetails;
