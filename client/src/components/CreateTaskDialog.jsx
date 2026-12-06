import { useId, useState } from "react";
import { ListPlusIcon } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@clerk/react";
import toast from "react-hot-toast";
import api, { authHeaders, errorMessage } from "../configs/api";
import { addTask } from "../features/workspaceSlice";
import { TASK_TYPE, TASK_STATUS, PRIORITY, optionsOf } from "../lib/constants";
import { todayInput } from "../lib/dates";
import { Field, Modal, ModalActions } from "./ui";

const emptyForm = { title: "", description: "", type: "TASK", status: "TODO", priority: "MEDIUM", assigneeId: "", due_date: "" };

export default function CreateTaskDialog({ open, onClose, projectId }) {
    const id = useId();
    const dispatch = useDispatch();
    const { getToken } = useAuth();
    const currentWorkspace = useSelector((state) => state.workspace?.currentWorkspace || null);
    const project = currentWorkspace?.projects.find((p) => p.id === projectId);
    const teamMembers = project?.members || [];

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState({});
    const [formData, setFormData] = useState(emptyForm);
    const set = (patch) => setFormData((prev) => ({ ...prev, ...patch }));

    const close = () => { setFormData(emptyForm); setErrors({}); onClose(); };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const next = {};
        if (!formData.title.trim()) next.title = "Give the task a title.";
        if (!formData.assigneeId) next.assigneeId = "Choose who is responsible for this task.";
        if (!formData.due_date) next.due_date = "Pick a due date.";
        setErrors(next);
        if (Object.keys(next).length) return;

        setIsSubmitting(true);
        try {
            const { data } = await api.post("/api/tasks", { ...formData, projectId }, await authHeaders(getToken));
            dispatch(addTask(data.task));
            toast.success(data.message || "Task created");
            close();
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Modal open={open} onClose={close} icon={ListPlusIcon} title="Create task" subtitle={project && <>In <span className="font-semibold text-iris-ink">{project.name}</span></>} size="max-w-md">
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Field label="Title" htmlFor={`${id}-title`} error={errors.title}>
                    <input id={`${id}-title`} className="input" value={formData.title} onChange={(e) => set({ title: e.target.value })} placeholder="What needs to be done?" aria-invalid={!!errors.title} required />
                </Field>

                <Field label="Description" htmlFor={`${id}-desc`}>
                    <textarea id={`${id}-desc`} className="input h-24" value={formData.description} onChange={(e) => set({ description: e.target.value })} placeholder="Add details the assignee should know" />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Type" htmlFor={`${id}-type`}>
                        <select id={`${id}-type`} className="input" value={formData.type} onChange={(e) => set({ type: e.target.value })}>
                            {optionsOf(TASK_TYPE).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                    </Field>
                    <Field label="Priority" htmlFor={`${id}-priority`}>
                        <select id={`${id}-priority`} className="input" value={formData.priority} onChange={(e) => set({ priority: e.target.value })}>
                            {optionsOf(PRIORITY).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                    </Field>
                    <Field label="Assignee" htmlFor={`${id}-assignee`} error={errors.assigneeId}>
                        <select id={`${id}-assignee`} className="input" value={formData.assigneeId} onChange={(e) => set({ assigneeId: e.target.value })} aria-invalid={!!errors.assigneeId}>
                            <option value="">Select assignee</option>
                            {teamMembers.map((m) => <option key={m.user.id} value={m.user.id}>{m.user.name || m.user.email}</option>)}
                        </select>
                    </Field>
                    <Field label="Status" htmlFor={`${id}-status`}>
                        <select id={`${id}-status`} className="input" value={formData.status} onChange={(e) => set({ status: e.target.value })}>
                            {optionsOf(TASK_STATUS).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                    </Field>
                </div>

                <Field label="Due date" htmlFor={`${id}-due`} error={errors.due_date}>
                    <input id={`${id}-due`} type="date" className="input" value={formData.due_date} min={todayInput()} onChange={(e) => set({ due_date: e.target.value })} aria-invalid={!!errors.due_date} />
                </Field>

                <ModalActions onCancel={close} submitLabel="Create task" busyLabel="Creating…" busy={isSubmitting} />
            </form>
        </Modal>
    );
}
