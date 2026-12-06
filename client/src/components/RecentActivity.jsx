import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Clock } from "lucide-react";
import { useSelector } from "react-redux";
import { TASK_STATUS, TASK_TYPE, TONES } from "../lib/constants";
import { formatTimestamp } from "../lib/dates";
import { Avatar, Badge, CardHeader, EmptyState, cx } from "./ui";

const LIMIT = 8;

const RecentActivity = () => {
    const currentWorkspace = useSelector((state) => state.workspace.currentWorkspace);

    // Most recently updated tasks first
    const tasks = useMemo(
        () => (currentWorkspace?.projects ?? [])
            .flatMap((project) => project.tasks.map((task) => ({ ...task, projectName: project.name })))
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
            .slice(0, LIMIT),
        [currentWorkspace]
    );

    return (
        <section className="card overflow-hidden">
            <CardHeader title="Recent activity" />
            {tasks.length === 0 ? (
                <EmptyState icon={Clock} tone="sun" title="No activity yet" description="Tasks you create and update will show up here." />
            ) : (
                <ul className="divide-y divide-line">
                    {tasks.map((task) => {
                        const type = TASK_TYPE[task.type] ?? TASK_TYPE.TASK;
                        const status = TASK_STATUS[task.status] ?? TASK_STATUS.TODO;
                        return (
                            <li key={task.id}>
                                <Link to={`/taskDetails?projectId=${task.projectId}&taskId=${task.id}`} className="flex items-start gap-4 p-4 transition-colors hover:bg-surface-2/60 sm:px-5">
                                    <span className={cx("mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl", TONES[type.tone].soft)}>
                                        <type.icon className={cx("size-4", TONES[type.tone].text)} />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-start justify-between gap-3">
                                            <h4 className="truncate font-semibold">{task.title}</h4>
                                            <Badge tone={status.tone} dot className="shrink-0">{status.label}</Badge>
                                        </div>
                                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3">
                                            <span>{type.label} in {task.projectName}</span>
                                            {task.assignee && <span className="flex items-center gap-1.5"><Avatar user={task.assignee} size="size-4" className="!text-[9px]" />{task.assignee.name}</span>}
                                            <span>{formatTimestamp(task.updatedAt, "MMM d, h:mm a")}</span>
                                        </div>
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

export default RecentActivity;
