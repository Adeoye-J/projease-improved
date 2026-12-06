import { useId, useState } from "react";
import { FolderPlusIcon, XIcon } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@clerk/react";
import toast from "react-hot-toast";
import api, { authHeaders, errorMessage } from "../configs/api";
import { addProject } from "../features/workspaceSlice";
import { PROJECT_STATUS, PRIORITY, optionsOf } from "../lib/constants";
import { Field, Modal, ModalActions } from "./ui";

const emptyForm = { name: "", description: "", status: "PLANNING", priority: "MEDIUM", start_date: "", end_date: "", team_members: [], team_lead: "", progress: 0 };

const CreateProjectDialog = ({ open, onClose }) => {
    const id = useId();
    const dispatch = useDispatch();
    const { getToken } = useAuth();
    const { currentWorkspace } = useSelector((state) => state.workspace);

    const [formData, setFormData] = useState(emptyForm);
    const [errors, setErrors] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    const members = currentWorkspace?.members ?? [];
    const set = (patch) => setFormData((prev) => ({ ...prev, ...patch }));
    const label = (m) => (m.user.name ? `${m.user.name} · ${m.user.email}` : m.user.email);

    const close = () => { setFormData(emptyForm); setErrors({}); onClose(); };

    const validate = () => {
        const next = {};
        if (!formData.name.trim()) next.name = "Give the project a name.";
        if (!formData.team_lead) next.team_lead = "Choose who leads this project.";
        if (formData.start_date && formData.end_date && formData.end_date < formData.start_date) next.end_date = "The end date can't be before the start date.";
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validate() || !currentWorkspace) return;

        setIsSubmitting(true);
        try {
            const { data } = await api.post("/api/projects", { ...formData, workspaceId: currentWorkspace.id }, await authHeaders(getToken));
            dispatch(addProject(data.project));
            toast.success(data.message || "Project created");
            close();
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setIsSubmitting(false);
        }
    };

    const addMember = (email) => {
        if (email && !formData.team_members.includes(email)) set({ team_members: [...formData.team_members, email] });
    };

    return (
        <Modal open={open} onClose={close} icon={FolderPlusIcon} title="Create project" subtitle={currentWorkspace && <>In workspace <span className="font-semibold text-iris-ink">{currentWorkspace.name}</span></>}>
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Field label="Project name" htmlFor={`${id}-name`} error={errors.name}>
                    <input id={`${id}-name`} className="input" value={formData.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Website relaunch" aria-invalid={!!errors.name} required />
                </Field>

                <Field label="Description" htmlFor={`${id}-desc`}>
                    <textarea id={`${id}-desc`} className="input h-20" value={formData.description} onChange={(e) => set({ description: e.target.value })} placeholder="What is this project about?" />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Status" htmlFor={`${id}-status`}>
                        <select id={`${id}-status`} className="input" value={formData.status} onChange={(e) => set({ status: e.target.value })}>
                            {optionsOf(PROJECT_STATUS).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                    </Field>
                    <Field label="Priority" htmlFor={`${id}-priority`}>
                        <select id={`${id}-priority`} className="input" value={formData.priority} onChange={(e) => set({ priority: e.target.value })}>
                            {optionsOf(PRIORITY).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                    </Field>
                    <Field label="Start date" htmlFor={`${id}-start`}>
                        <input id={`${id}-start`} type="date" className="input" value={formData.start_date} onChange={(e) => set({ start_date: e.target.value })} />
                    </Field>
                    <Field label="End date" htmlFor={`${id}-end`} error={errors.end_date}>
                        <input id={`${id}-end`} type="date" className="input" value={formData.end_date} min={formData.start_date || undefined} onChange={(e) => set({ end_date: e.target.value })} aria-invalid={!!errors.end_date} />
                    </Field>
                </div>

                <Field label="Project lead" htmlFor={`${id}-lead`} error={errors.team_lead} hint="The lead manages tasks and can add project members.">
                    <select id={`${id}-lead`} className="input" value={formData.team_lead} aria-invalid={!!errors.team_lead}
                        onChange={(e) => set({ team_lead: e.target.value, team_members: e.target.value ? [...new Set([...formData.team_members, e.target.value])] : formData.team_members })}>
                        <option value="">Select a lead</option>
                        {members.map((m) => <option key={m.user.email} value={m.user.email}>{label(m)}</option>)}
                    </select>
                </Field>

                <Field label="Team members" htmlFor={`${id}-members`}>
                    <select id={`${id}-members`} className="input" value="" onChange={(e) => addMember(e.target.value)}>
                        <option value="">Add a team member</option>
                        {members.filter((m) => !formData.team_members.includes(m.user.email)).map((m) => (
                            <option key={m.user.email} value={m.user.email}>{label(m)}</option>
                        ))}
                    </select>
                    {formData.team_members.length > 0 && (
                        <ul className="mt-2 flex flex-wrap gap-2">
                            {formData.team_members.map((email) => (
                                <li key={email} className="flex items-center gap-1 rounded-full bg-brand-soft py-1 pl-3 pr-1.5 text-xs font-medium text-iris-ink">
                                    {email}
                                    <button type="button" onClick={() => set({ team_members: formData.team_members.filter((m) => m !== email) })} className="grid size-5 place-items-center rounded-full hover:bg-brand/20" aria-label={`Remove ${email}`}>
                                        <XIcon className="size-3" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </Field>

                <ModalActions onCancel={close} submitLabel="Create project" busyLabel="Creating…" busy={isSubmitting} disabled={!currentWorkspace} />
            </form>
        </Modal>
    );
};

export default CreateProjectDialog;
