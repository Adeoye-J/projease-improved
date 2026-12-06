import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { format, isSameDay, isBefore, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths, startOfToday, getDay } from "date-fns";
import { CalendarIcon, Clock, ChevronLeft, ChevronRight } from "lucide-react";
import { PRIORITY, TASK_TYPE, TONES } from "../lib/constants";
import { isOverdue, toLocalDate } from "../lib/dates";
import { Badge, cx } from "./ui";

// Full class names so Tailwind can generate them
const PRIORITY_EDGE = { LOW: "!border-l-sky", MEDIUM: "!border-l-sun", HIGH: "!border-l-coral" };

const TaskLink = ({ task, children, className }) => (
    <Link to={`/taskDetails?projectId=${task.projectId}&taskId=${task.id}`} className={className}>{children}</Link>
);

const ProjectCalendar = ({ tasks }) => {
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const today = startOfToday();

    const dated = useMemo(() => tasks.map((task) => ({ ...task, due: toLocalDate(task.due_date) })).filter((t) => t.due), [tasks]);
    const tasksOn = (date) => dated.filter((task) => isSameDay(task.due, date));

    const upcomingTasks = dated.filter((t) => t.status !== "DONE" && !isBefore(t.due, today)).sort((a, b) => a.due - b.due).slice(0, 5);
    const overdueTasks = dated.filter(isOverdue);

    const days = eachDayOfInterval({ start: startOfMonth(currentMonth), end: endOfMonth(currentMonth) });
    const leadingBlanks = getDay(days[0]); // weeks start on Sunday, so offset the 1st into the right column
    const selectedTasks = tasksOn(selectedDate);

    return (
        <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
                <section className="card p-4 sm:p-5">
                    <div className="mb-4 flex items-center justify-between gap-3">
                        <h2 className="flex items-center gap-2 text-base font-bold"><CalendarIcon className="size-5 text-ink-3" />{format(currentMonth, "MMMM yyyy")}</h2>
                        <div className="flex items-center gap-1">
                            <button onClick={() => { setCurrentMonth(new Date()); setSelectedDate(new Date()); }} className="btn btn-secondary btn-sm">Today</button>
                            <button onClick={() => setCurrentMonth((m) => subMonths(m, 1))} className="btn btn-ghost !p-2" aria-label="Previous month"><ChevronLeft className="size-5" /></button>
                            <button onClick={() => setCurrentMonth((m) => addMonths(m, 1))} className="btn btn-ghost !p-2" aria-label="Next month"><ChevronRight className="size-5" /></button>
                        </div>
                    </div>

                    <div className="mb-2 grid grid-cols-7 text-center text-xs font-semibold text-ink-3">
                        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <div key={day}>{day}</div>)}
                    </div>

                    <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                        {Array.from({ length: leadingBlanks }, (_, i) => <div key={`blank-${i}`} aria-hidden="true" />)}
                        {days.map((day) => {
                            const dayTasks = tasksOn(day);
                            const isSelected = isSameDay(day, selectedDate);
                            const isToday = isSameDay(day, today);
                            const hasOverdue = dayTasks.some(isOverdue);
                            return (
                                <button
                                    key={day.toISOString()}
                                    onClick={() => setSelectedDate(day)}
                                    aria-label={`${format(day, "EEEE d MMMM")}${dayTasks.length ? `, ${dayTasks.length} task${dayTasks.length === 1 ? "" : "s"} due` : ""}`}
                                    aria-pressed={isSelected}
                                    className={cx(
                                        "flex h-12 flex-col items-center justify-center rounded-lg border text-sm transition-colors sm:h-16",
                                        isSelected ? "border-brand bg-brand text-on-brand" : "border-transparent bg-surface-2/60 hover:bg-brand-soft",
                                        !isSelected && hasOverdue && "!border-coral/60",
                                        !isSelected && isToday && "ring-2 ring-brand/50",
                                    )}
                                >
                                    <span className="font-semibold">{format(day, "d")}</span>
                                    {dayTasks.length > 0 && (
                                        <span className={cx("mt-0.5 text-[10px] font-semibold", isSelected ? "text-on-brand/90" : "text-iris-ink")}>
                                            {dayTasks.length}<span className="hidden sm:inline"> task{dayTasks.length === 1 ? "" : "s"}</span>
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </section>

                <section className="card p-4 sm:p-5">
                    <h3 className="mb-3 font-display text-base font-bold">Due on {format(selectedDate, "MMM d, yyyy")}</h3>
                    {selectedTasks.length === 0 ? (
                        <p className="py-4 text-center text-sm text-ink-3">No tasks are due on this day.</p>
                    ) : (
                        <ul className="space-y-2.5">
                            {selectedTasks.map((task) => {
                                const type = TASK_TYPE[task.type] ?? TASK_TYPE.TASK;
                                return (
                                    <li key={task.id}>
                                        <TaskLink task={task} className={cx("block rounded-xl border-l-4 bg-surface-2/60 p-4 transition-colors hover:bg-surface-2", PRIORITY_EDGE[task.priority])}>
                                            <div className="flex items-start justify-between gap-3">
                                                <h4 className="font-semibold">{task.title}</h4>
                                                <Badge tone={type.tone} icon={type.icon}>{type.label}</Badge>
                                            </div>
                                            <p className="mt-1.5 text-xs text-ink-3">{PRIORITY[task.priority]?.label} priority{task.assignee && ` · ${task.assignee.name}`}</p>
                                        </TaskLink>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>
            </div>

            <div className="space-y-6">
                <section className="card p-4 sm:p-5">
                    <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold"><Clock className="size-4 text-ink-3" /> Upcoming</h3>
                    {upcomingTasks.length === 0 ? (
                        <p className="py-3 text-center text-sm text-ink-3">No upcoming tasks</p>
                    ) : (
                        <ul className="space-y-2">
                            {upcomingTasks.map((task) => (
                                <li key={task.id}>
                                    <TaskLink task={task} className="block rounded-lg bg-surface-2/60 p-3 transition-colors hover:bg-surface-2">
                                        <p className="text-sm font-semibold">{task.title}</p>
                                        <p className="mt-0.5 text-xs text-ink-3">Due {format(task.due, "MMM d")}</p>
                                    </TaskLink>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                {overdueTasks.length > 0 && (
                    <section className="card border-coral/50 p-4 sm:p-5">
                        <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-coral-ink"><Clock className="size-4" /> Overdue ({overdueTasks.length})</h3>
                        <ul className="space-y-2">
                            {overdueTasks.slice(0, 5).map((task) => (
                                <li key={task.id}>
                                    <TaskLink task={task} className={cx("block rounded-lg p-3 transition-colors hover:brightness-95", TONES.coral.soft)}>
                                        <p className="text-sm font-semibold">{task.title}</p>
                                        <p className="mt-0.5 text-xs text-coral-ink">Due {format(task.due, "MMM d")}</p>
                                    </TaskLink>
                                </li>
                            ))}
                        </ul>
                        {overdueTasks.length > 5 && <p className="mt-2 text-center text-xs text-ink-3">+{overdueTasks.length - 5} more</p>}
                    </section>
                )}
            </div>
        </div>
    );
};

export default ProjectCalendar;
