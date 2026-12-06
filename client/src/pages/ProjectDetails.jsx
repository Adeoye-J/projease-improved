import { useState, useMemo } from "react";
import { useSelector } from "react-redux";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeftIcon, PlusIcon, SettingsIcon, BarChart3Icon, CalendarIcon, ListChecksIcon, CalendarRangeIcon, FolderSearchIcon, CheckCircle2Icon, ClockIcon, UsersIcon, Columns3Icon, ActivityIcon } from "lucide-react";
import ProjectAnalytics from "../components/ProjectAnalytics";
import ProjectSettings from "../components/ProjectSettings";
import CreateTaskDialog from "../components/CreateTaskDialog";
import ProjectCalendar from "../components/ProjectCalendar";
import ProjectTasks from "../components/ProjectTasks";
import KanbanBoard from "../components/KanbanBoard";
import ProjectActivity from "../components/ProjectActivity";
import { Avatar, Badge, EmptyState, StatTile, cx } from "../components/ui";
import { PRIORITY, PROJECT_STATUS } from "../lib/constants";
import { formatDate } from "../lib/dates";
import { usePermissions } from "../lib/hooks";

const TABS = [
    { key: "tasks", label: "Tasks", icon: ListChecksIcon },
    { key: "board", label: "Board", icon: Columns3Icon },
    { key: "calendar", label: "Calendar", icon: CalendarIcon },
    { key: "analytics", label: "Analytics", icon: BarChart3Icon },
    { key: "activity", label: "Activity", icon: ActivityIcon },
    { key: "settings", label: "Settings", icon: SettingsIcon },
];

export default function ProjectDetail() {
    const [searchParams, setSearchParams] = useSearchParams();
    const id = searchParams.get("id");
    const requestedTab = searchParams.get("tab");
    const activeTab = TABS.some((t) => t.key === requestedTab) ? requestedTab : "tasks";

    const projects = useSelector((state) => state?.workspace?.currentWorkspace?.projects || []);
    const project = useMemo(() => projects.find((p) => p.id === id) ?? null, [projects, id]);
    const tasks = project?.tasks ?? [];
    const { isLead } = usePermissions();
    const [showCreateTask, setShowCreateTask] = useState(false);

    if (!project) {
        return (
            <div className="card mx-auto mt-10 max-w-lg">
                <EmptyState icon={FolderSearchIcon} tone="coral" title="Project not found" description="It may have been removed, or it belongs to a different workspace."
                    action={<Link to="/projects" className="btn btn-primary">Back to projects</Link>} />
            </div>
        );
    }

    const status = PROJECT_STATUS[project.status] ?? PROJECT_STATUS.PLANNING;
    const lead = project.members?.find((m) => m.userId === project.team_lead)?.user ?? project.owner;
    const canManage = isLead(project);

    return (
        <div className="space-y-6">
            <div>
                <Link to="/projects" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-ink-3 hover:text-ink"><ArrowLeftIcon className="size-4" /> All projects</Link>
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className="text-[1.75rem] font-bold sm:text-[2rem]">{project.name}</h1>
                            <Badge tone={status.tone} dot>{status.label}</Badge>
                            <Badge tone={PRIORITY[project.priority]?.tone}>{PRIORITY[project.priority]?.label} priority</Badge>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-ink-3">
                            {lead && <span className="flex items-center gap-2"><Avatar user={lead} size="size-5" />Led by <span className="font-semibold text-ink-2">{lead.name || lead.email}</span></span>}
                            {(project.start_date || project.end_date) && (
                                <span className="flex items-center gap-1.5"><CalendarRangeIcon className="size-4" />{formatDate(project.start_date, "MMM d, yyyy")} → {formatDate(project.end_date, "MMM d, yyyy")}</span>
                            )}
                        </div>
                    </div>
                    {canManage && <button onClick={() => setShowCreateTask(true)} className="btn btn-primary shrink-0"><PlusIcon className="size-4" /> New task</button>}
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatTile icon={ListChecksIcon} tone="iris" label="Total tasks" value={tasks.length} />
                <StatTile icon={CheckCircle2Icon} tone="mint" label="Completed" value={tasks.filter((t) => t.status === "DONE").length} />
                <StatTile icon={ClockIcon} tone="sun" label="In progress" value={tasks.filter((t) => t.status === "IN_PROGRESS").length} />
                <StatTile icon={UsersIcon} tone="sky" label="Team members" value={project.members?.length || 0} />
            </div>

            <div>
                <div role="tablist" aria-label="Project views" className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line">
                    {TABS.map((tab) => (
                        <button
                            key={tab.key}
                            role="tab"
                            id={`tab-${tab.key}`}
                            aria-selected={activeTab === tab.key}
                            aria-controls="tab-panel"
                            onClick={() => setSearchParams({ id, tab: tab.key })}
                            className={cx(
                                "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors",
                                activeTab === tab.key ? "border-brand text-iris-ink" : "border-transparent text-ink-3 hover:text-ink",
                            )}
                        >
                            <tab.icon className="size-4" />{tab.label}
                        </button>
                    ))}
                </div>

                <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${activeTab}`} className="pt-6">
                    {activeTab === "tasks" && <ProjectTasks tasks={tasks} canManage={canManage} />}
                    {activeTab === "board" && <KanbanBoard tasks={tasks} canManage={canManage} />}
                    {activeTab === "calendar" && <ProjectCalendar tasks={tasks} />}
                    {activeTab === "analytics" && <ProjectAnalytics tasks={tasks} project={project} />}
                    {activeTab === "activity" && <ProjectActivity key={project.id} projectId={project.id} />}
                    {activeTab === "settings" && <ProjectSettings key={project.id} project={project} />}
                </div>
            </div>

            <CreateTaskDialog open={showCreateTask} onClose={() => setShowCreateTask(false)} projectId={id} />
        </div>
    );
}
