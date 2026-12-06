import { useId, useState } from "react";
import { MailIcon, UserPlusIcon } from "lucide-react";
import { useSelector } from "react-redux";
import { useOrganization } from "@clerk/react";
import toast from "react-hot-toast";
import { Field, Modal, ModalActions } from "./ui";

// Invitations go through Clerk (the workspace is a Clerk organization). When the invitee accepts,
// the server's Inngest job adds them to the workspace with the chosen role.
const InviteMemberDialog = ({ open, onClose }) => {
    const id = useId();
    const currentWorkspace = useSelector((state) => state.workspace?.currentWorkspace || null);
    const { organization, isLoaded } = useOrganization();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formData, setFormData] = useState({ email: "", role: "org:member" });

    const close = () => { setFormData({ email: "", role: "org:member" }); onClose(); };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!organization || organization.id !== currentWorkspace?.id) {
            toast.error("Still switching to this workspace. Try again in a moment.");
            return;
        }

        setIsSubmitting(true);
        try {
            await organization.inviteMember({ emailAddress: formData.email.trim(), role: formData.role });
            toast.success(`Invitation sent to ${formData.email.trim()}`);
            close();
        } catch (error) {
            toast.error(error?.errors?.[0]?.longMessage || error?.errors?.[0]?.message || error?.message || "Couldn't send the invitation.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Modal open={open} onClose={close} icon={UserPlusIcon} title="Invite team member" subtitle={currentWorkspace && <>To workspace <span className="font-semibold text-iris-ink">{currentWorkspace.name}</span></>} size="max-w-md">
            <form onSubmit={handleSubmit} className="space-y-4">
                <Field label="Email address" htmlFor={`${id}-email`}>
                    <div className="relative">
                        <MailIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
                        <input id={`${id}-email`} type="email" className="input pl-10" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="name@company.com" required />
                    </div>
                </Field>

                <Field label="Role" htmlFor={`${id}-role`} hint="Admins can create projects and invite people.">
                    <select id={`${id}-role`} className="input" value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value })}>
                        <option value="org:member">Member</option>
                        <option value="org:admin">Admin</option>
                    </select>
                </Field>

                <ModalActions onCancel={close} submitLabel="Send invitation" busyLabel="Sending…" busy={isSubmitting} disabled={!isLoaded || !currentWorkspace} />
            </form>
        </Modal>
    );
};

export default InviteMemberDialog;
