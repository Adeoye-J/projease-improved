import { useId, useState } from "react";
import { PencilIcon } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@clerk/react";
import toast from "react-hot-toast";
import api, { authHeaders, errorMessage } from "../configs/api";
import { updateTask } from "../features/workspaceSlice";
import { TASK_TYPE, TASK_STATUS, PRIORITY, optionsOf } from "../lib/constants";
import { toInputDate } from "../lib/dates";
import { Field, Modal, ModalActions } from "./ui";

// Mount only while editing (the form starts from the task's current values)
export default function EditTaskDialog({ task, onClose }) {
    const id = useId();
    const dispatch = useDispatch();
    const { getToken } = useAuth();
    const project = useSelector((state) => state.workspace.currentWorkspace?.projects.find((p) => p.id === task.projectId));
    const members = project?.members ?? [];

    const [form, setForm] = useState({
        title: task.title, description: task.description ?? "", type: task.type, status: task.status,
        priority: task.priority, assigneeId: task.assigneeId, due_date: toInputDate(task.due_date),
    });
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        const next = {};
        if (!form.title.trim()) next.title = "A task needs a title.";
        if (!form.due_date) next.due_date = "Pick a due date.";
        setErrors(next);
        if (Object.keys(next).length) return;

        setBusy(true);
        try {
            const { data } = await api.put(`/api/tasks/${task.id}`, form, await authHeaders(getToken));
            dispatch(updateTask(data.task));
            toast.success(data.message || "Task updated");
            onClose();
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Modal open onClose={onClose} icon={PencilIcon} title="Edit task" subtitle={project && <>In <span className="font-semibold text-iris-ink">{project.name}</span></>} size="max-w-md">
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Field label="Title" htmlFor={`${id}-title`} error={errors.title}>
                    <input id={`${id}-title`} className="input" value={form.title} onChange={(e) => set({ title: e.target.value })} aria-invalid={!!errors.title} />
                </Field>
                <Field label="Description" htmlFor={`${id}-desc`}>
                    <textarea id={`${id}-desc`} className="input h-24" value={form.description} onChange={(e) => set({ description: e.target.value })} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Type" htmlFor={`${id}-type`}>
                        <select id={`${id}-type`} className="input" value={form.type} onChange={(e) => set({ type: e.target.value })}>{optionsOf(TASK_TYPE).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                    </Field>
                    <Field label="Priority" htmlFor={`${id}-priority`}>
                        <select id={`${id}-priority`} className="input" value={form.priority} onChange={(e) => set({ priority: e.target.value })}>{optionsOf(PRIORITY).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                    </Field>
                    <Field label="Assignee" htmlFor={`${id}-assignee`}>
                        <select id={`${id}-assignee`} className="input" value={form.assigneeId} onChange={(e) => set({ assigneeId: e.target.value })}>
                            {members.map((m) => <option key={m.user.id} value={m.user.id}>{m.user.name || m.user.email}</option>)}
                        </select>
                    </Field>
                    <Field label="Status" htmlFor={`${id}-status`}>
                        <select id={`${id}-status`} className="input" value={form.status} onChange={(e) => set({ status: e.target.value })}>{optionsOf(TASK_STATUS).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                    </Field>
                </div>
                <Field label="Due date" htmlFor={`${id}-due`} error={errors.due_date}>
                    <input id={`${id}-due`} type="date" className="input" value={form.due_date} onChange={(e) => set({ due_date: e.target.value })} aria-invalid={!!errors.due_date} />
                </Field>
                <ModalActions onCancel={onClose} submitLabel="Save changes" busyLabel="Saving…" busy={busy} />
            </form>
        </Modal>
    );
}
