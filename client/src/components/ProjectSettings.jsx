import { useId, useState } from "react";
import { PlusIcon, SaveIcon, LockIcon, Trash2Icon, UserMinusIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@clerk/react";
import toast from "react-hot-toast";
import api, { authHeaders, errorMessage } from "../configs/api";
import { removeProject, removeProjectMember, updateProject } from "../features/workspaceSlice";
import { PROJECT_STATUS, PRIORITY, optionsOf } from "../lib/constants";
import { toInputDate } from "../lib/dates";
import { usePermissions } from "../lib/hooks";
import { Avatar, Badge, Field, Modal, ModalActions } from "./ui";
import AddProjectMember from "./AddProjectMember";

const fromProject = (p) => ({
    name: p.name ?? "",
    description: p.description ?? "",
    status: p.status,
    priority: p.priority,
    start_date: toInputDate(p.start_date),
    end_date: toInputDate(p.end_date),
    progress: p.progress ?? 0,
});

// Mount with key={project.id} so switching project resets the form
export default function ProjectSettings({ project }) {
    const id = useId();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const currentWorkspace = useSelector((state) => state.workspace.currentWorkspace);
    const { canEditProject, isLead } = usePermissions();
    const canEdit = canEditProject(project);

    const [formData, setFormData] = useState(() => fromProject(project));
    const [dateError, setDateError] = useState("");
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [removing, setRemoving] = useState(null); // member being removed
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [confirmName, setConfirmName] = useState("");
    const [busy, setBusy] = useState(false);
    const set = (patch) => setFormData((prev) => ({ ...prev, ...patch }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (formData.start_date && formData.end_date && formData.end_date < formData.start_date) {
            setDateError("The end date can't be before the start date.");
            return;
        }
        setDateError("");
        setIsSubmitting(true);
        try {
            const { data } = await api.put("/api/projects", { ...formData, id: project.id, workspaceId: currentWorkspace.id }, await authHeaders(getToken));
            dispatch(updateProject(data.project));
            toast.success(data.message || "Project updated");
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleRemoveMember = async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
            await api.delete(`/api/projects/${project.id}/members/${removing.userId}`, await authHeaders(getToken));
            dispatch(removeProjectMember({ projectId: project.id, userId: removing.userId }));
            toast.success(`${removing.user?.name || "Member"} was removed`);
            setRemoving(null);
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setBusy(false);
        }
    };

    const handleDeleteProject = async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
            await api.delete(`/api/projects/${project.id}`, await authHeaders(getToken));
            toast.success("Project deleted");
            navigate("/projects");
            dispatch(removeProject(project.id));
        } catch (error) {
            toast.error(errorMessage(error));
            setBusy(false);
        }
    };

    return (
        <div className="grid items-start gap-6 lg:grid-cols-2">
            <section className="card p-5 sm:p-6">
                <div className="mb-5 flex items-center justify-between gap-3">
                    <h2 className="text-lg font-bold">Project details</h2>
                    {!canEdit && <Badge tone="slate" icon={LockIcon}>Read only</Badge>}
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <fieldset disabled={!canEdit || isSubmitting} className="space-y-4 disabled:opacity-80">
                        <Field label="Project name" htmlFor={`${id}-name`}>
                            <input id={`${id}-name`} className="input" value={formData.name} onChange={(e) => set({ name: e.target.value })} required />
                        </Field>
                        <Field label="Description" htmlFor={`${id}-desc`}>
                            <textarea id={`${id}-desc`} className="input h-24" value={formData.description} onChange={(e) => set({ description: e.target.value })} />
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
                            <Field label="End date" htmlFor={`${id}-end`} error={dateError}>
                                <input id={`${id}-end`} type="date" className="input" value={formData.end_date} min={formData.start_date || undefined} onChange={(e) => set({ end_date: e.target.value })} aria-invalid={!!dateError} />
                            </Field>
                        </div>
                        <div>
                            <label htmlFor={`${id}-progress`} className="label flex justify-between"><span>Progress</span><span className="text-iris-ink">{formData.progress}%</span></label>
                            <input id={`${id}-progress`} type="range" min="0" max="100" step="5" value={formData.progress} onChange={(e) => set({ progress: Number(e.target.value) })} className="w-full accent-brand" />
                        </div>
                    </fieldset>

                    {canEdit ? (
                        <button type="submit" disabled={isSubmitting} className="btn btn-primary ml-auto flex"><SaveIcon className="size-4" />{isSubmitting ? "Saving…" : "Save changes"}</button>
                    ) : (
                        <p className="text-sm text-ink-3">Only workspace admins and the project lead can edit these details.</p>
                    )}
                </form>
            </section>

            <section className="card p-5 sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                    <h2 className="text-lg font-bold">Team members <span className="text-sm font-medium text-ink-3">({project.members.length})</span></h2>
                    {isLead(project) && (
                        <button type="button" onClick={() => setIsDialogOpen(true)} className="btn btn-secondary btn-sm"><PlusIcon className="size-4" /> Add member</button>
                    )}
                </div>
                <AddProjectMember open={isDialogOpen} onClose={() => setIsDialogOpen(false)} project={project} />

                {project.members.length === 0 ? (
                    <p className="py-6 text-center text-sm text-ink-3">No members yet.</p>
                ) : (
                    <ul className="space-y-2">
                        {project.members.map((member) => (
                            <li key={member.id ?? member.userId} className="flex items-center gap-3 rounded-xl bg-surface-2/60 p-3">
                                <Avatar user={member.user} size="size-9" />
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold">{member.user?.name || "Unknown"}</p>
                                    <p className="truncate text-xs text-ink-3">{member.user?.email}</p>
                                </div>
                                {project.team_lead === member.userId && <Badge tone="iris">Lead</Badge>}
                                {isLead(project) && project.team_lead !== member.userId && (
                                    <button type="button" onClick={() => setRemoving(member)} className="btn btn-ghost !p-2 text-ink-3 hover:!text-coral-ink" aria-label={`Remove ${member.user?.name || "member"} from project`}><UserMinusIcon className="size-4" /></button>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {canEdit && (
                <section className="card border-coral/40 p-5 sm:p-6 lg:col-span-2">
                    <h2 className="text-lg font-bold text-coral-ink">Danger zone</h2>
                    <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <p className="max-w-xl text-sm text-ink-2">Deleting a project permanently removes its tasks, comments and activity for everyone. This can't be undone.</p>
                        <button type="button" onClick={() => { setConfirmName(""); setDeleteOpen(true); }} className="btn btn-danger shrink-0"><Trash2Icon className="size-4" /> Delete project</button>
                    </div>
                </section>
            )}

            <Modal open={!!removing} onClose={() => setRemoving(null)} icon={UserMinusIcon} title={`Remove ${removing?.user?.name || "member"}?`} subtitle="They lose access to this project's tasks. People with unfinished tasks must be reassigned first." size="max-w-md">
                <form onSubmit={handleRemoveMember}><ModalActions onCancel={() => setRemoving(null)} submitLabel="Remove from project" busyLabel="Removing…" busy={busy} danger /></form>
            </Modal>

            <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} icon={Trash2Icon} title="Delete this project?" subtitle={<>Type <span className="font-semibold text-ink">{project.name}</span> to confirm.</>} size="max-w-md">
                <form onSubmit={handleDeleteProject} className="space-y-4">
                    <input className="input" value={confirmName} onChange={(e) => setConfirmName(e.target.value)} aria-label="Type the project name to confirm" placeholder={project.name} autoComplete="off" />
                    <ModalActions onCancel={() => setDeleteOpen(false)} submitLabel="Delete project" busyLabel="Deleting…" busy={busy} disabled={confirmName !== project.name} danger />
                </form>
            </Modal>
        </div>
    );
}
