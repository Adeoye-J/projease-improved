import { useId, useState } from "react";
import { UserPlusIcon } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@clerk/react";
import toast from "react-hot-toast";
import api, { authHeaders, errorMessage } from "../configs/api";
import { addProjectMember } from "../features/workspaceSlice";
import { Field, Modal, ModalActions } from "./ui";

const AddProjectMember = ({ open, onClose, project }) => {
    const id = useId();
    const dispatch = useDispatch();
    const { getToken } = useAuth();
    const currentWorkspace = useSelector((state) => state.workspace?.currentWorkspace || null);

    const [email, setEmail] = useState("");
    const [isAdding, setIsAdding] = useState(false);

    // Only people already in the workspace, and not yet in this project
    const projectMemberIds = new Set(project?.members?.map((m) => m.userId));
    const candidates = (currentWorkspace?.members ?? []).filter((m) => !projectMemberIds.has(m.userId));

    const close = () => { setEmail(""); onClose(); };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsAdding(true);
        try {
            const { data } = await api.post(`/api/projects/${project.id}/addMember`, { email }, await authHeaders(getToken));
            dispatch(addProjectMember({ projectId: project.id, member: data.member }));
            toast.success(data.message || "Member added");
            close();
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setIsAdding(false);
        }
    };

    return (
        <Modal open={open} onClose={close} icon={UserPlusIcon} title="Add member to project" subtitle={project && <>Adding to <span className="font-semibold text-iris-ink">{project.name}</span></>} size="max-w-md">
            <form onSubmit={handleSubmit} className="space-y-4">
                <Field label="Workspace member" htmlFor={`${id}-member`} hint={candidates.length === 0 ? "Everyone in this workspace is already on the project." : undefined}>
                    <select id={`${id}-member`} className="input" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={candidates.length === 0}>
                        <option value="">Select a member</option>
                        {candidates.map((m) => <option key={m.user.id} value={m.user.email}>{m.user.name ? `${m.user.name} · ${m.user.email}` : m.user.email}</option>)}
                    </select>
                </Field>
                <ModalActions onCancel={close} submitLabel="Add member" busyLabel="Adding…" busy={isAdding} disabled={!email} />
            </form>
        </Modal>
    );
};

export default AddProjectMember;
