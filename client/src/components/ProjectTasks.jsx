import toast from "react-hot-toast";
import { useDispatch } from "react-redux";
import { useAuth } from "@clerk/react";
import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarIcon, Trash2Icon, XIcon, ListChecksIcon, PencilIcon } from "lucide-react";
import api, { authHeaders, errorMessage } from "../configs/api";
import { deleteTask, updateTask } from "../features/workspaceSlice";
import { PRIORITY, TASK_STATUS, TASK_TYPE, optionsOf } from "../lib/constants";
import { formatDate, isOverdue } from "../lib/dates";
import { Avatar, Badge, EmptyState, Modal, ModalActions, cx } from "./ui";
import EditTaskDialog from "./EditTaskDialog";

const FILTERS = {
    status: { label: "All statuses", options: optionsOf(TASK_STATUS) },
    type: { label: "All types", options: optionsOf(TASK_TYPE) },
    priority: { label: "All priorities", options: optionsOf(PRIORITY) },
};
const emptyFilters = { status: "", type: "", priority: "", assignee: "" };

const StatusSelect = ({ task, canEdit, busy, onChange, className }) => (
    <select
        aria-label={`Status of ${task.title}`}
        value={task.status}
        disabled={!canEdit || busy}
        title={canEdit ? undefined : "Only the project lead can change task status"}
        onChange={(e) => onChange(task.id, e.target.value)}
        className={cx("input !py-1.5 !pl-2.5 !text-[13px] font-medium", className)}
    >
        {optionsOf(TASK_STATUS).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
);

const ProjectTasks = ({ tasks, canManage }) => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const [selectedTasks, setSelectedTasks] = useState([]);
    const [filters, setFilters] = useState(emptyFilters);
    const [busyTaskId, setBusyTaskId] = useState(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [editTask, setEditTask] = useState(null);

    const assigneeList = useMemo(() => {
        const seen = new Map();
        tasks.forEach((t) => { if (t.assignee) seen.set(t.assignee.id, t.assignee.name || t.assignee.email); });
        return [...seen.entries()];
    }, [tasks]);

    const filteredTasks = useMemo(() => tasks.filter((task) => {
        const { status, type, priority, assignee } = filters;
        return (!status || task.status === status) && (!type || task.type === type) && (!priority || task.priority === priority) && (!assignee || task.assignee?.id === assignee);
    }), [filters, tasks]);

    const hasFilters = Object.values(filters).some(Boolean);
    const allSelected = filteredTasks.length > 0 && filteredTasks.every((t) => selectedTasks.includes(t.id));
    const toggleOne = (id) => setSelectedTasks((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
    const toggleAll = () => setSelectedTasks(allSelected ? [] : filteredTasks.map((t) => t.id));

    const handleStatusChange = async (taskId, status) => {
        setBusyTaskId(taskId);
        try {
            const { data } = await api.put(`/api/tasks/${taskId}`, { status }, await authHeaders(getToken));
            dispatch(updateTask(data.task));
            toast.success("Status updated");
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setBusyTaskId(null);
        }
    };

    const handleDelete = async (e) => {
        e.preventDefault();
        setIsDeleting(true);
        try {
            const { data } = await api.delete("/api/tasks/delete", { ...(await authHeaders(getToken)), data: { tasksIds: selectedTasks } });
            dispatch(deleteTask(selectedTasks));
            setSelectedTasks([]);
            setConfirmOpen(false);
            toast.success(data.message || "Tasks deleted");
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setIsDeleting(false);
        }
    };

    const openTask = (task) => navigate(`/taskDetails?projectId=${task.projectId}&taskId=${task.id}`);

    if (tasks.length === 0) {
        return (
            <div className="card">
                <EmptyState icon={ListChecksIcon} title="No tasks in this project yet" description={canManage ? "Use “New task” to add the first one and assign it to someone." : "The project lead can add tasks."} />
            </div>
        );
    }

    return (
        <div>
            {/* Filters */}
            <div className="mb-4 flex flex-wrap items-center gap-2">
                {Object.entries(FILTERS).map(([name, { label, options }]) => (
                    <select key={name} aria-label={`Filter by ${name}`} value={filters[name]} onChange={(e) => setFilters((prev) => ({ ...prev, [name]: e.target.value }))} className="input !w-auto !py-1.5 !text-[13px]">
                        <option value="">{label}</option>
                        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                ))}
                <select aria-label="Filter by assignee" value={filters.assignee} onChange={(e) => setFilters((prev) => ({ ...prev, assignee: e.target.value }))} className="input !w-auto !py-1.5 !text-[13px]">
                    <option value="">All assignees</option>
                    {assigneeList.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>

                {hasFilters && <button type="button" onClick={() => setFilters(emptyFilters)} className="btn btn-ghost btn-sm"><XIcon className="size-3.5" /> Reset filters</button>}

                {canManage && selectedTasks.length > 0 && (
                    <button type="button" onClick={() => setConfirmOpen(true)} className="btn btn-danger btn-sm ml-auto">
                        <Trash2Icon className="size-3.5" /> Delete {selectedTasks.length} selected
                    </button>
                )}
            </div>

            {/* Table (large screens) */}
            <div className="card hidden overflow-hidden lg:block">
                <div className="overflow-x-auto">
                    <table className="min-w-full text-left text-sm">
                        <thead className="bg-surface-2/70 text-xs font-semibold text-ink-3">
                            <tr>
                                {canManage && (
                                    <th className="w-10 py-3 pl-4"><input type="checkbox" className="check" aria-label="Select all tasks" checked={allSelected} onChange={toggleAll} /></th>
                                )}
                                <th className="px-4 py-3">Title</th>
                                <th className="px-4 py-3">Type</th>
                                <th className="px-4 py-3">Priority</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Assignee</th>
                                <th className="px-4 py-3">Due</th>
                                {canManage && <th className="w-12 px-2 py-3"><span className="sr-only">Edit</span></th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                            {filteredTasks.length === 0 ? (
                                <tr><td colSpan={canManage ? 8 : 6} className="py-10 text-center text-ink-3">No tasks match these filters.</td></tr>
                            ) : filteredTasks.map((task) => {
                                const type = TASK_TYPE[task.type] ?? TASK_TYPE.TASK;
                                const overdue = isOverdue(task);
                                return (
                                    <tr key={task.id} onClick={() => openTask(task)} className="group cursor-pointer transition-colors hover:bg-surface-2/60">
                                        {canManage && (
                                            <td className="py-3 pl-4" onClick={(e) => e.stopPropagation()}>
                                                <input type="checkbox" className="check" aria-label={`Select ${task.title}`} checked={selectedTasks.includes(task.id)} onChange={() => toggleOne(task.id)} />
                                            </td>
                                        )}
                                        <td className="max-w-xs px-4 py-3 font-semibold"><span className="line-clamp-1">{task.title}</span></td>
                                        <td className="px-4 py-3"><Badge tone={type.tone} icon={type.icon}>{type.label}</Badge></td>
                                        <td className="px-4 py-3"><Badge tone={PRIORITY[task.priority]?.tone}>{PRIORITY[task.priority]?.label}</Badge></td>
                                        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                                            <StatusSelect task={task} canEdit={canManage} busy={busyTaskId === task.id} onChange={handleStatusChange} className="!w-36" />
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="flex items-center gap-2"><Avatar user={task.assignee} size="size-6" />{task.assignee?.name || "—"}</span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className={cx("flex items-center gap-1.5 whitespace-nowrap", overdue ? "font-semibold text-coral-ink" : "text-ink-2")}>
                                                <CalendarIcon className="size-4" />{formatDate(task.due_date, "dd MMM")}{overdue && " · overdue"}
                                            </span>
                                        </td>
                                        {canManage && (
                                            <td className="px-2 py-3" onClick={(e) => e.stopPropagation()}>
                                                <button type="button" onClick={() => setEditTask(task)} className="btn btn-ghost !p-2" aria-label={`Edit ${task.title}`}><PencilIcon className="size-4" /></button>
                                            </td>
                                        )}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Cards (small screens) */}
            <div className="space-y-3 lg:hidden">
                {filteredTasks.length === 0 && <p className="card py-8 text-center text-ink-3">No tasks match these filters.</p>}
                {filteredTasks.map((task) => {
                    const type = TASK_TYPE[task.type] ?? TASK_TYPE.TASK;
                    const overdue = isOverdue(task);
                    return (
                        <div key={task.id} className="card p-4">
                            <div className="flex items-start gap-3">
                                {canManage && <input type="checkbox" className="check mt-1" aria-label={`Select ${task.title}`} checked={selectedTasks.includes(task.id)} onChange={() => toggleOne(task.id)} />}
                                <button type="button" onClick={() => openTask(task)} className="min-w-0 flex-1 text-left">
                                    <h3 className="font-display text-base font-bold">{task.title}</h3>
                                    <div className="mt-2 flex flex-wrap gap-2">
                                        <Badge tone={type.tone} icon={type.icon}>{type.label}</Badge>
                                        <Badge tone={PRIORITY[task.priority]?.tone}>{PRIORITY[task.priority]?.label}</Badge>
                                    </div>
                                </button>
                            </div>
                            <div className="mt-3 grid grid-cols-2 items-center gap-3 text-sm">
                                <StatusSelect task={task} canEdit={canManage} busy={busyTaskId === task.id} onChange={handleStatusChange} />
                                <span className={cx("flex items-center justify-end gap-1.5", overdue ? "font-semibold text-coral-ink" : "text-ink-2")}><CalendarIcon className="size-4" />{formatDate(task.due_date, "dd MMM")}</span>
                            </div>
                            <div className="mt-3 flex items-center justify-between gap-2">
                                <p className="flex items-center gap-2 text-sm text-ink-2"><Avatar user={task.assignee} size="size-6" />{task.assignee?.name || "Unassigned"}</p>
                                {canManage && <button type="button" onClick={() => setEditTask(task)} className="btn btn-secondary btn-sm"><PencilIcon className="size-3.5" /> Edit</button>}
                            </div>
                        </div>
                    );
                })}
            </div>

            {editTask && <EditTaskDialog key={editTask.id} task={editTask} onClose={() => setEditTask(null)} />}

            <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} icon={Trash2Icon} title={`Delete ${selectedTasks.length} task${selectedTasks.length === 1 ? "" : "s"}?`} subtitle="This also deletes their comments and can't be undone." size="max-w-md">
                <form onSubmit={handleDelete}>
                    <ModalActions onCancel={() => setConfirmOpen(false)} submitLabel="Delete tasks" busyLabel="Deleting…" busy={isDeleting} danger />
                </form>
            </Modal>
        </div>
    );
};

export default ProjectTasks;
