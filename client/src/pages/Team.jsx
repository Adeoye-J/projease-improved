import { useMemo, useState } from "react";
import { UsersIcon, Search, UserPlus, Activity, ListChecksIcon, SearchXIcon } from "lucide-react";
import { useSelector } from "react-redux";
import InviteMemberDialog from "../components/InviteMemberDialog";
import { Avatar, Badge, EmptyState, PageHeader, StatTile } from "../components/ui";
import { usePermissions } from "../lib/hooks";

const RoleBadge = ({ role }) => <Badge tone={role === "ADMIN" ? "iris" : "slate"}>{role === "ADMIN" ? "Admin" : "Member"}</Badge>;

const Team = () => {
    const [searchTerm, setSearchTerm] = useState("");
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const currentWorkspace = useSelector((state) => state?.workspace?.currentWorkspace || null);
    const { isAdmin } = usePermissions();

    const users = useMemo(() => currentWorkspace?.members ?? [], [currentWorkspace]);
    const projects = useMemo(() => currentWorkspace?.projects ?? [], [currentWorkspace]);
    const taskCount = useMemo(() => projects.reduce((n, p) => n + p.tasks.length, 0), [projects]);
    const activeProjects = projects.filter((p) => p.status !== "CANCELLED" && p.status !== "COMPLETED").length;

    const filteredUsers = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return users.filter((m) => !q || m.user?.name?.toLowerCase().includes(q) || m.user?.email?.toLowerCase().includes(q));
    }, [users, searchTerm]);

    return (
        <div className="space-y-6">
            <PageHeader
                title="Team"
                description="The people in this workspace and the roles they hold."
                actions={isAdmin && <button onClick={() => setIsDialogOpen(true)} className="btn btn-primary"><UserPlus className="size-4" /> Invite member</button>}
            />
            <InviteMemberDialog open={isDialogOpen} onClose={() => setIsDialogOpen(false)} />

            <div className="grid gap-4 sm:grid-cols-3">
                <StatTile icon={UsersIcon} tone="iris" label="Total members" value={users.length} />
                <StatTile icon={Activity} tone="mint" label="Active projects" value={activeProjects} />
                <StatTile icon={ListChecksIcon} tone="sky" label="Total tasks" value={taskCount} />
            </div>

            <div className="relative max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
                <input type="search" aria-label="Search team members" placeholder="Search by name or email" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="input pl-10" />
            </div>

            {filteredUsers.length === 0 ? (
                <div className="card">
                    <EmptyState
                        icon={users.length === 0 ? UsersIcon : SearchXIcon}
                        tone={users.length === 0 ? "iris" : "sun"}
                        title={users.length === 0 ? "No team members yet" : "No members match your search"}
                        description={users.length === 0 ? "Invite people to start collaborating." : "Try a different name or email."}
                    />
                </div>
            ) : (
                <>
                    {/* Table */}
                    <div className="card hidden overflow-hidden sm:block">
                        <div className="overflow-x-auto">
                            <table className="min-w-full text-left text-sm">
                                <thead className="bg-surface-2/70 text-xs font-semibold text-ink-3">
                                    <tr><th className="px-5 py-3">Name</th><th className="px-5 py-3">Email</th><th className="px-5 py-3">Role</th></tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                    {filteredUsers.map((member) => (
                                        <tr key={member.id} className="transition-colors hover:bg-surface-2/60">
                                            <td className="px-5 py-3"><span className="flex items-center gap-3"><Avatar user={member.user} size="size-9" /><span className="font-semibold">{member.user?.name || "Unknown user"}</span></span></td>
                                            <td className="px-5 py-3 text-ink-3">{member.user?.email}</td>
                                            <td className="px-5 py-3"><RoleBadge role={member.role} /></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Cards */}
                    <ul className="space-y-3 sm:hidden">
                        {filteredUsers.map((member) => (
                            <li key={member.id} className="card flex items-center gap-3 p-4">
                                <Avatar user={member.user} size="size-10" />
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-semibold">{member.user?.name || "Unknown user"}</p>
                                    <p className="truncate text-sm text-ink-3">{member.user?.email}</p>
                                </div>
                                <RoleBadge role={member.role} />
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
};

export default Team;
