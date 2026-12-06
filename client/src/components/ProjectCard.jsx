import { Link } from "react-router-dom";
import { CalendarIcon } from "lucide-react";
import { PRIORITY, PROJECT_STATUS, TONES } from "../lib/constants";
import { formatDate } from "../lib/dates";
import { Avatar, Badge, ProgressBar, cx } from "./ui";

const ProjectCard = ({ project }) => {
    const status = PROJECT_STATUS[project.status] ?? PROJECT_STATUS.PLANNING;
    const members = project.members ?? [];

    return (
        <Link
            to={`/projectsDetail?id=${project.id}&tab=tasks`}
            className="card group relative flex flex-col overflow-hidden p-5 transition hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-lg hover:shadow-brand/10"
        >
            <span className={cx("absolute inset-x-0 top-0 h-1", TONES[status.tone].bar)} aria-hidden="true" />

            <div className="flex items-start justify-between gap-3">
                <h3 className="truncate text-lg font-bold group-hover:text-iris-ink">{project.name}</h3>
                <Badge tone={status.tone} dot>{status.label}</Badge>
            </div>
            <p className="mt-1.5 line-clamp-2 min-h-[2.6em] text-sm text-ink-3">{project.description || "No description"}</p>

            <div className="mt-5">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-ink-3">Progress</span>
                    <span className="font-semibold text-ink-2">{project.progress || 0}%</span>
                </div>
                <ProgressBar value={project.progress} tone={status.tone === "slate" ? "iris" : status.tone} />
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
                <div className="flex -space-x-2">
                    {members.slice(0, 4).map((m) => <Avatar key={m.id ?? m.userId} user={m.user} size="size-7" className="ring-2 ring-surface" />)}
                    {members.length > 4 && <span className="grid size-7 place-items-center rounded-full bg-surface-2 text-[11px] font-semibold text-ink-2 ring-2 ring-surface">+{members.length - 4}</span>}
                </div>
                <div className="flex items-center gap-3 text-xs text-ink-3">
                    <Badge tone={PRIORITY[project.priority]?.tone}>{PRIORITY[project.priority]?.label}</Badge>
                    {project.end_date && <span className="flex items-center gap-1"><CalendarIcon className="size-3.5" />{formatDate(project.end_date, "MMM d")}</span>}
                </div>
            </div>
        </Link>
    );
};

export default ProjectCard;
