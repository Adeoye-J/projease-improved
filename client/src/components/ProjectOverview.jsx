import { Link } from "react-router-dom";
import { ArrowRight, Calendar, UsersIcon, FolderOpen } from "lucide-react";
import { useSelector } from "react-redux";
import { PRIORITY, PROJECT_STATUS } from "../lib/constants";
import { formatDate } from "../lib/dates";
import { usePermissions } from "../lib/hooks";
import { Badge, CardHeader, EmptyState, ProgressBar } from "./ui";

const ProjectOverview = ({ onCreateProject }) => {
    const currentWorkspace = useSelector((state) => state?.workspace?.currentWorkspace || null);
    const { isAdmin } = usePermissions();
    const projects = currentWorkspace?.projects ?? [];

    return (
        <section className="card overflow-hidden">
            <CardHeader
                title="Project overview"
                action={<Link to="/projects" className="flex items-center gap-1.5 text-sm font-semibold text-iris-ink hover:underline">View all <ArrowRight className="size-4" /></Link>}
            />

            {projects.length === 0 ? (
                <EmptyState
                    icon={FolderOpen}
                    title="No projects yet"
                    description={isAdmin ? "Create the first project to start planning work with your team." : "A workspace admin can create the first project."}
                    action={isAdmin && <button onClick={onCreateProject} className="btn btn-primary">Create your first project</button>}
                />
            ) : (
                <ul className="divide-y divide-line">
                    {projects.slice(0, 5).map((project) => {
                        const status = PROJECT_STATUS[project.status] ?? PROJECT_STATUS.PLANNING;
                        return (
                            <li key={project.id}>
                                <Link to={`/projectsDetail?id=${project.id}&tab=tasks`} className="block p-5 transition-colors hover:bg-surface-2/60">
                                    <div className="flex items-start justify-between gap-4">
                                        <div className="min-w-0">
                                            <h3 className="truncate font-display text-base font-bold">{project.name}</h3>
                                            <p className="mt-0.5 line-clamp-1 text-sm text-ink-3">{project.description || "No description"}</p>
                                        </div>
                                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                                            <Badge tone={PRIORITY[project.priority]?.tone}>{PRIORITY[project.priority]?.label}</Badge>
                                            <Badge tone={status.tone} dot>{status.label}</Badge>
                                        </div>
                                    </div>
                                    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-3">
                                        <span className="flex items-center gap-1.5"><UsersIcon className="size-3.5" />{project.members?.length ?? 0} member{project.members?.length === 1 ? "" : "s"}</span>
                                        {project.end_date && <span className="flex items-center gap-1.5"><Calendar className="size-3.5" />Ends {formatDate(project.end_date, "MMM d, yyyy")}</span>}
                                    </div>
                                    <div className="mt-3 flex items-center gap-3">
                                        <ProgressBar value={project.progress} tone={status.tone === "slate" ? "iris" : status.tone} />
                                        <span className="w-10 text-right text-xs font-semibold text-ink-2">{project.progress || 0}%</span>
                                    </div>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
};

export default ProjectOverview;
