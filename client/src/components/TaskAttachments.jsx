import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@clerk/react";
import toast from "react-hot-toast";
import { DownloadIcon, FileTextIcon, ImageIcon, PaperclipIcon, Trash2Icon, UploadCloudIcon } from "lucide-react";
import api, { authHeaders, errorMessage } from "../configs/api";
import { useStableGetToken, usePermissions } from "../lib/hooks";
import { formatTimestamp } from "../lib/dates";
import { formatBytes } from "../lib/format";
import { Avatar, Modal, ModalActions, Skeleton, cx } from "./ui";

// Browser → Cloudinary directly (so large files never pass through our server), using a one-file signature
// from our API; then we ask our API to confirm what arrived. XHR rather than fetch so we can show progress.
const uploadToStorage = (file, sign, onProgress) => new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);
    form.append("api_key", sign.apiKey);
    form.append("timestamp", sign.timestamp);
    form.append("signature", sign.signature);
    form.append("public_id", sign.publicId);
    form.append("type", sign.type);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", sign.uploadUrl);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("The upload was rejected by file storage.")));
    xhr.onerror = () => reject(new Error("Network error while uploading. Please try again."));
    xhr.send(form);
});

export default function TaskAttachments({ task, project }) {
    const { userId } = useAuth();
    const getToken = useStableGetToken();
    const { isAdmin, isLead } = usePermissions();
    const inputRef = useRef(null);
    const [items, setItems] = useState(null);
    const [policy, setPolicy] = useState(null);
    const [uploads, setUploads] = useState([]); // { id, name, progress }
    const [dragging, setDragging] = useState(false);
    const [toDelete, setToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const load = useCallback(async () => {
        try {
            const { data } = await api.get(`/api/tasks/${task.id}/attachments`, await authHeaders(getToken));
            setItems(data.attachments);
            setPolicy(data.upload);
        } catch (e) {
            setItems([]);
            setPolicy({ allowed: false, message: errorMessage(e) });
        }
    }, [task.id, getToken]);

    useEffect(() => { load(); }, [load]);

    const uploadOne = async (file) => {
        const id = `${file.name}-${Date.now()}-${Math.random()}`;
        const setProgress = (progress) => setUploads((u) => u.map((x) => (x.id === id ? { ...x, progress } : x)));
        setUploads((u) => [...u, { id, name: file.name, progress: 0 }]);
        try {
            if (!policy.acceptedTypes.includes(file.type)) throw new Error(`“${file.name}” is a type of file that can't be attached.`);
            if (file.size > policy.maxFileBytes) throw new Error(`“${file.name}” is larger than ${formatBytes(policy.maxFileBytes)}.`);
            const headers = await authHeaders(getToken);
            const { data: sign } = await api.post(`/api/tasks/${task.id}/attachments/sign`, { filename: file.name, mimeType: file.type, size: file.size }, headers);
            await uploadToStorage(file, sign, setProgress);
            const { data } = await api.post(`/api/tasks/${task.id}/attachments`, { publicId: sign.publicId, resourceType: sign.resourceType, filename: file.name, mimeType: file.type }, await authHeaders(getToken));
            setItems((prev) => [data.attachment, ...(prev ?? [])]);
        } catch (e) {
            toast.error(e.response ? errorMessage(e) : e.message);
        } finally {
            setUploads((u) => u.filter((x) => x.id !== id));
        }
    };

    const onFiles = (fileList) => { [...fileList].forEach(uploadOne); if (inputRef.current) inputRef.current.value = ""; };

    const download = async (attachment) => {
        try {
            const { data } = await api.get(`/api/attachments/${attachment.id}/download`, await authHeaders(getToken));
            window.location.assign(data.url);
        } catch (e) {
            toast.error(errorMessage(e));
        }
    };

    const confirmDelete = async (e) => {
        e.preventDefault();
        setDeleting(true);
        try {
            await api.delete(`/api/attachments/${toDelete.id}`, await authHeaders(getToken));
            setItems((prev) => prev.filter((a) => a.id !== toDelete.id));
            toast.success("File deleted");
            setToDelete(null);
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setDeleting(false);
        }
    };

    const canDelete = (a) => a.uploaderId === userId || isLead(project) || isAdmin;

    return (
        <section className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><PaperclipIcon className="size-4 text-ink-3" /> Attachments {items && <span className="text-sm font-medium text-ink-3">({items.length})</span>}</h2>

            {items === null ? <Skeleton className="h-16" /> : (
                <>
                    {policy?.allowed ? (
                        <div
                            onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
                            onDrop={(e) => { e.preventDefault(); setDragging(false); onFiles(e.dataTransfer.files); }}
                            className={cx("rounded-xl border border-dashed p-4 text-center transition-colors", dragging ? "border-brand bg-brand-soft/60" : "border-line")}
                        >
                            <UploadCloudIcon className="mx-auto size-6 text-ink-3" />
                            <p className="mt-1 text-sm text-ink-2">Drop files here or <button type="button" onClick={() => inputRef.current?.click()} className="font-semibold text-iris-ink hover:underline">browse</button></p>
                            <p className="text-xs text-ink-3">Images, PDF, Office files, text and zip. Up to {formatBytes(policy.maxFileBytes)} each.</p>
                            <input ref={inputRef} type="file" multiple className="sr-only" aria-label="Attach files" accept={policy.acceptedTypes.join(",")} onChange={(e) => onFiles(e.target.files)} />
                        </div>
                    ) : (
                        <div className="rounded-xl bg-surface-2/70 p-4 text-sm text-ink-2">
                            <p>{policy?.message}</p>
                            {policy?.code === "ATTACHMENTS_NOT_IN_PLAN" && (isAdmin ? <Link to="/billing" className="mt-2 inline-block font-semibold text-iris-ink hover:underline">See plans</Link> : <p className="mt-1 text-xs text-ink-3">Ask a workspace admin to upgrade.</p>)}
                        </div>
                    )}

                    {uploads.length > 0 && (
                        <ul className="mt-3 space-y-2" aria-live="polite">
                            {uploads.map((u) => (
                                <li key={u.id} className="text-sm">
                                    <div className="flex justify-between"><span className="truncate">{u.name}</span><span className="text-ink-3">{Math.round(u.progress * 100)}%</span></div>
                                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${u.progress * 100}%` }} /></div>
                                </li>
                            ))}
                        </ul>
                    )}

                    {items.length > 0 && (
                        <ul className="mt-3 divide-y divide-line">
                            {items.map((a) => {
                                const Icon = a.resourceType === "image" ? ImageIcon : FileTextIcon;
                                return (
                                    <li key={a.id} className="flex items-center gap-3 py-2.5">
                                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink-3"><Icon className="size-4" /></span>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold">{a.filename}</p>
                                            <p className="flex items-center gap-1.5 text-xs text-ink-3"><Avatar user={a.uploader} size="size-4" className="!text-[8px]" />{formatBytes(a.size)} · {a.uploader?.name} · {formatTimestamp(a.createdAt, "dd MMM")}</p>
                                        </div>
                                        <button onClick={() => download(a)} className="btn btn-ghost !p-2" aria-label={`Download ${a.filename}`}><DownloadIcon className="size-4" /></button>
                                        {canDelete(a) && <button onClick={() => setToDelete(a)} className="btn btn-ghost !p-2 hover:!text-coral-ink" aria-label={`Delete ${a.filename}`}><Trash2Icon className="size-4" /></button>}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                    {items.length === 0 && uploads.length === 0 && policy?.allowed && <p className="mt-3 text-center text-xs text-ink-3">No files attached yet.</p>}
                </>
            )}

            <Modal open={!!toDelete} onClose={() => setToDelete(null)} icon={Trash2Icon} title="Delete this file?" subtitle={toDelete && <>“{toDelete.filename}” will be removed for everyone.</>} size="max-w-md">
                <form onSubmit={confirmDelete}><ModalActions onCancel={() => setToDelete(null)} submitLabel="Delete file" busyLabel="Deleting…" busy={deleting} danger /></form>
            </Modal>
        </section>
    );
}
