import { useState, useRef, useEffect } from "react";
import { ChevronsUpDownIcon, CheckIcon, PlusIcon } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useClerk, useOrganizationList } from "@clerk/react";
import { setCurrentWorkspace } from "../features/workspaceSlice";
import { Avatar } from "./ui";

function WorkspaceDropdown() {
    const { setActive, isLoaded } = useOrganizationList();
    const { openCreateOrganization } = useClerk();

    const { workspaces, currentWorkspace } = useSelector((state) => state.workspace);
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    const dispatch = useDispatch();
    const navigate = useNavigate();

    const onSelectWorkspace = (id) => {
        dispatch(setCurrentWorkspace(id));
        setIsOpen(false);
        navigate("/dashboard");
    };

    // Close on outside click / Escape
    useEffect(() => {
        const onPointer = (e) => { if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setIsOpen(false); };
        const onKey = (e) => { if (e.key === "Escape") setIsOpen(false); };
        document.addEventListener("mousedown", onPointer);
        document.addEventListener("keydown", onKey);
        return () => { document.removeEventListener("mousedown", onPointer); document.removeEventListener("keydown", onKey); };
    }, []);

    // Keep Clerk's active organization in step with the workspace shown in the app
    // (Clerk needs it for things like inviting members)
    const currentId = currentWorkspace?.id;
    useEffect(() => {
        if (currentId && isLoaded) setActive({ organization: currentId });
    }, [currentId, isLoaded, setActive]);

    const asUser = (w) => ({ name: w?.name, image: w?.image_url });

    return (
        <div className="relative mx-3 mt-5 mb-4" ref={dropdownRef}>
            <button
                onClick={() => setIsOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                className="flex w-full items-center gap-3 rounded-xl bg-white/[.07] p-2.5 text-left ring-1 ring-white/10 transition hover:bg-white/10"
            >
                <Avatar user={asUser(currentWorkspace)} size="size-9" className="rounded-lg! text-sm" />
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-white">{currentWorkspace?.name || "Select workspace"}</span>
                    <span className="block truncate text-xs text-white/55">{workspaces.length} workspace{workspaces.length !== 1 ? "s" : ""}</span>
                </span>
                <ChevronsUpDownIcon className="size-4 shrink-0 text-white/50" />
            </button>

            {isOpen && (
                <div role="listbox" className="anim-pop absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-line bg-surface text-ink shadow-xl">
                    <p className="px-4 pt-3 pb-1 text-xs font-semibold text-ink-3">Your workspaces</p>
                    <div className="max-h-64 overflow-y-auto p-1.5">
                        {workspaces.map((workspace) => (
                            <button
                                key={workspace.id}
                                role="option"
                                aria-selected={currentWorkspace?.id === workspace.id}
                                onClick={() => onSelectWorkspace(workspace.id)}
                                className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-surface-2"
                            >
                                <Avatar user={asUser(workspace)} size="size-8" className="rounded-lg!" />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-semibold">{workspace.name}</span>
                                    <span className="block truncate text-xs text-ink-3">{workspace.members?.length ?? 0} member{workspace.members?.length === 1 ? "" : "s"}</span>
                                </span>
                                {currentWorkspace?.id === workspace.id && <CheckIcon className="size-4 shrink-0 text-brand" />}
                            </button>
                        ))}
                    </div>
                    <div className="border-t border-line p-1.5">
                        <button
                            onClick={() => { openCreateOrganization({ afterCreateOrganizationUrl: "/dashboard", skipInvitationScreen: true }); setIsOpen(false); }}
                            className="flex w-full items-center gap-2 rounded-lg p-2 text-sm font-semibold text-iris-ink hover:bg-brand-soft"
                        >
                            <PlusIcon className="size-4" /> Create workspace
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

export default WorkspaceDropdown;
