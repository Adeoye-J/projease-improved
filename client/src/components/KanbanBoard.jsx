import { useState } from "react";
import { useDispatch } from "react-redux";
import { useAuth } from "@clerk/react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { CalendarIcon, GripVerticalIcon } from "lucide-react";
import api, { authHeaders, errorMessage } from "../configs/api";
import { updateTask } from "../features/workspaceSlice";
import { PRIORITY, TASK_STATUS, TASK_TYPE, TONES, optionsOf } from "../lib/constants";
import { formatDate, isOverdue } from "../lib/dates";
import { Avatar, Badge, cx } from "./ui";

const COLUMNS = ["TODO", "IN_PROGRESS", "DONE"];

// Drag cards between columns to change a task's status. Only the project lead can change status
// (the server enforces it), so for everyone else the board is read-only.
// Every lead also gets a "Move to" menu on each card, which works with keyboard and on touch screens,
// where browsers don't support drag and drop.
const KanbanBoard = ({ tasks, canManage }) => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const [dragId, setDragId] = useState(null);
    const [overColumn, setOverColumn] = useState(null);

    const move = async (task, status) => {
        if (!canManage || task.status === status) return;
        const previous = task.status;
        dispatch(updateTask({ id: task.id, projectId: task.projectId, status })); // optimistic
        try {
            const { data } = await api.put(`/api/tasks/${task.id}`, { status }, await authHeaders(getToken));
            dispatch(updateTask(data.task));
        } catch (error) {
            dispatch(updateTask({ id: task.id, projectId: task.projectId, status: previous })); // roll back
            toast.error(errorMessage(error));
        }
    };

    const onDrop = (e, status) => {
        e.preventDefault();
        const task = tasks.find((t) => t.id === (e.dataTransfer.getData("text/plain") || dragId));
        setOverColumn(null);
        setDragId(null);
        if (task) move(task, status);
    };

    return (
        <div>
            {!canManage && <p className="mb-4 text-sm text-ink-3">Only the project lead can move tasks between columns.</p>}
            <div className="grid gap-4 md:grid-cols-3">
                {COLUMNS.map((status) => {
                    const meta = TASK_STATUS[status];
                    const items = tasks.filter((t) => t.status === status);
                    const isOver = overColumn === status && dragId;
                    return (
                        <section
                            key={status}
                            aria-label={`${meta.label}, ${items.length} tasks`}
                            onDragOver={(e) => { if (canManage) { e.preventDefault(); setOverColumn(status); } }}
                            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOverColumn(null); }}
                            onDrop={(e) => canManage && onDrop(e, status)}
                            className={cx("flex min-h-48 flex-col rounded-2xl border bg-surface-2/60 p-3 transition-colors", isOver ? "border-brand bg-brand-soft/60 ring-2 ring-brand/30" : "border-line")}
                        >
                            <header className="mb-3 flex items-center gap-2 px-1">
                                <span className={cx("size-2.5 rounded-full", TONES[meta.tone].dot)} />
                                <h3 className="font-display text-sm font-bold">{meta.label}</h3>
                                <span className="ml-auto rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-ink-2">{items.length}</span>
                            </header>

                            <div className="flex flex-1 flex-col gap-2.5">
                                {items.map((task) => {
                                    const type = TASK_TYPE[task.type] ?? TASK_TYPE.TASK;
                                    const overdue = isOverdue(task);
                                    return (
                                        <article
                                            key={task.id}
                                            draggable={canManage}
                                            onDragStart={(e) => { e.dataTransfer.setData("text/plain", task.id); e.dataTransfer.effectAllowed = "move"; setDragId(task.id); }}
                                            onDragEnd={() => { setDragId(null); setOverColumn(null); }}
                                            className={cx("card group p-3.5 transition", canManage && "cursor-grab active:cursor-grabbing hover:border-brand/50 hover:shadow-md", dragId === task.id && "opacity-40")}
                                        >
                                            <div className="flex items-start gap-2">
                                                <button type="button" onClick={() => navigate(`/taskDetails?projectId=${task.projectId}&taskId=${task.id}`)} className="min-w-0 flex-1 text-left">
                                                    <p className={cx("text-sm font-semibold leading-snug", status === "DONE" && "text-ink-3 line-through decoration-mint/70")}>{task.title}</p>
                                                </button>
                                                {canManage && <GripVerticalIcon className="mt-0.5 size-4 shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />}
                                            </div>
                                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                                                <Badge tone={type.tone} icon={type.icon}>{type.label}</Badge>
                                                <Badge tone={PRIORITY[task.priority]?.tone}>{PRIORITY[task.priority]?.label}</Badge>
                                            </div>
                                            <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                                                <span className="flex min-w-0 items-center gap-1.5 text-ink-2"><Avatar user={task.assignee} size="size-5" /><span className="truncate">{task.assignee?.name}</span></span>
                                                <span className={cx("flex shrink-0 items-center gap-1", overdue ? "font-semibold text-coral-ink" : "text-ink-3")}><CalendarIcon className="size-3.5" />{formatDate(task.due_date, "MMM d")}</span>
                                            </div>
                                            {canManage && (
                                                <select aria-label={`Move “${task.title}” to`} value={task.status} onChange={(e) => move(task, e.target.value)} className="input mt-3 !py-1 !text-xs">
                                                    {optionsOf(TASK_STATUS).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                                                </select>
                                            )}
                                        </article>
                                    );
                                })}
                                {items.length === 0 && (
                                    <p className="grid flex-1 place-items-center rounded-xl border border-dashed border-line px-3 py-8 text-center text-xs text-ink-3">
                                        {canManage ? "Drop tasks here" : "No tasks"}
                                    </p>
                                )}
                            </div>
                        </section>
                    );
                })}
            </div>
        </div>
    );
};

export default KanbanBoard;
