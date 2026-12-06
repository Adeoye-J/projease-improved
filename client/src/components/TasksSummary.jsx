import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Clock, AlertTriangle, UserCheck } from "lucide-react";
import { useSelector } from "react-redux";
import { useAuth } from "@clerk/react";
import { PRIORITY, TASK_TYPE, TONES } from "../lib/constants";
import { formatDate, isOverdue } from "../lib/dates";
import { cx } from "./ui";

const PREVIEW = 3;

export default function TasksSummary() {
    const { userId } = useAuth();
    const currentWorkspace = useSelector((state) => state.workspace.currentWorkspace);
    const [expanded, setExpanded] = useState({});

    const cards = useMemo(() => {
        const tasks = (currentWorkspace?.projects ?? []).flatMap((project) => project.tasks);
        return [
            { key: "mine", title: "My tasks", icon: UserCheck, tone: "sky", items: tasks.filter((t) => t.assigneeId === userId && t.status !== "DONE"), empty: "Nothing assigned to you" },
            { key: "overdue", title: "Overdue", icon: AlertTriangle, tone: "coral", items: tasks.filter(isOverdue), empty: "No overdue tasks" },
            { key: "progress", title: "In progress", icon: Clock, tone: "sun", items: tasks.filter((t) => t.status === "IN_PROGRESS"), empty: "Nothing in progress" },
        ];
    }, [currentWorkspace, userId]);

    return (
        <div className="space-y-4">
            {cards.map((card) => {
                const isOpen = expanded[card.key];
                const shown = isOpen ? card.items : card.items.slice(0, PREVIEW);
                return (
                    <section key={card.key} className="card overflow-hidden">
                        <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
                            <span className={cx("grid size-8 place-items-center rounded-lg", TONES[card.tone].soft)}><card.icon className={cx("size-4", TONES[card.tone].text)} /></span>
                            <h3 className="flex-1 font-display text-base font-bold">{card.title}</h3>
                            <span className={cx("min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-bold", TONES[card.tone].chip)}>{card.items.length}</span>
                        </div>
                        <div className="p-3">
                            {card.items.length === 0 ? (
                                <p className="py-5 text-center text-sm text-ink-3">{card.empty}</p>
                            ) : (
                                <ul className="space-y-1">
                                    {shown.map((task) => {
                                        const Icon = (TASK_TYPE[task.type] ?? TASK_TYPE.TASK).icon;
                                        return (
                                            <li key={task.id}>
                                                <Link to={`/taskDetails?projectId=${task.projectId}&taskId=${task.id}`} className="block rounded-lg p-2.5 transition-colors hover:bg-surface-2">
                                                    <p className="truncate text-sm font-semibold">{task.title}</p>
                                                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-3">
                                                        <Icon className="size-3.5" />
                                                        {TASK_TYPE[task.type]?.label} · {PRIORITY[task.priority]?.label} priority · due {formatDate(task.due_date, "MMM d")}
                                                    </p>
                                                </Link>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                            {card.items.length > PREVIEW && (
                                <button onClick={() => setExpanded((prev) => ({ ...prev, [card.key]: !isOpen }))} className="mt-1 w-full rounded-lg py-2 text-sm font-semibold text-iris-ink hover:bg-brand-soft">
                                    {isOpen ? "Show less" : `Show ${card.items.length - PREVIEW} more`}
                                </button>
                            )}
                        </div>
                    </section>
                );
            })}
        </div>
    );
}
