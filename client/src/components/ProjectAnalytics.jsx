import { useMemo } from "react";
import { useSelector } from "react-redux";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, PieChart, Pie, Cell, Tooltip, CartesianGrid } from "recharts";
import { CheckCircle, Clock, AlertTriangle, Users } from "lucide-react";
import { PRIORITY, TASK_STATUS, TASK_TYPE, TONES } from "../lib/constants";
import { isOverdue } from "../lib/dates";
import { ProgressBar, StatTile } from "./ui";

// Recharts needs real colour values (not CSS classes), so keep a palette per theme
const PALETTE = {
    light: { axis: "#5f6c86", grid: "#dae1ed", slate: "#97a3bd", sun: "#ffb020", mint: "#12b981", iris: "#2d5bff", coral: "#ff5a6e", sky: "#38bdf8" },
    dark: { axis: "#8896b8", grid: "#243157", slate: "#5f6c86", sun: "#ffc23a", mint: "#34d399", iris: "#6f8cff", coral: "#ff7d8d", sky: "#5ccbff" },
};

const ChartTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const { name, value } = payload[0].payload;
    return <div className="rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-lg"><span className="font-semibold">{name}</span>: {value}</div>;
};

const ProjectAnalytics = ({ project, tasks }) => {
    const theme = useSelector((state) => state.theme.theme);
    const c = PALETTE[theme];

    const { stats, statusData, typeData, priorityData } = useMemo(() => {
        const stats = { total: tasks.length, completed: 0, inProgress: 0, overdue: 0 };
        const status = Object.fromEntries(Object.keys(TASK_STATUS).map((k) => [k, 0]));
        const type = Object.fromEntries(Object.keys(TASK_TYPE).map((k) => [k, 0]));
        const priority = Object.fromEntries(Object.keys(PRIORITY).map((k) => [k, 0]));

        tasks.forEach((t) => {
            if (t.status === "DONE") stats.completed++;
            if (t.status === "IN_PROGRESS") stats.inProgress++;
            if (isOverdue(t)) stats.overdue++;
            if (t.status in status) status[t.status]++;
            if (t.type in type) type[t.type]++;
            if (t.priority in priority) priority[t.priority]++;
        });

        return {
            stats,
            statusData: Object.entries(status).map(([k, v]) => ({ key: k, name: TASK_STATUS[k].label, value: v, color: c[TASK_STATUS[k].tone] })),
            typeData: Object.entries(type).filter(([, v]) => v > 0).map(([k, v]) => ({ key: k, name: TASK_TYPE[k].label, value: v, color: c[TASK_TYPE[k].tone] })),
            priorityData: Object.entries(priority).map(([k, v]) => ({ key: k, name: PRIORITY[k].label, value: v, tone: PRIORITY[k].tone, percentage: stats.total ? Math.round((v / stats.total) * 100) : 0 })),
        };
    }, [tasks, c]);

    const completionRate = stats.total ? Math.round((stats.completed / stats.total) * 100) : 0;

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatTile icon={CheckCircle} tone="mint" label="Completion rate" value={`${completionRate}%`} hint={`${stats.completed} of ${stats.total} tasks done`} />
                <StatTile icon={Clock} tone="sun" label="Active tasks" value={stats.inProgress} hint="in progress now" />
                <StatTile icon={AlertTriangle} tone="coral" label="Overdue tasks" value={stats.overdue} hint={stats.overdue ? "past their due date" : "nothing overdue"} />
                <StatTile icon={Users} tone="iris" label="Team size" value={project?.members?.length || 0} hint="people on this project" />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <section className="card p-5">
                    <h2 className="mb-4 text-base font-bold">Tasks by status</h2>
                    <div role="img" aria-label={`Tasks by status: ${statusData.map((d) => `${d.name} ${d.value}`).join(", ")}`}>
                        <ResponsiveContainer width="100%" height={280}>
                            <BarChart data={statusData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                                <CartesianGrid vertical={false} stroke={c.grid} />
                                <XAxis dataKey="name" tick={{ fill: c.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
                                <YAxis allowDecimals={false} tick={{ fill: c.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
                                <Tooltip content={<ChartTooltip />} cursor={{ fill: c.grid, opacity: 0.4 }} />
                                <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={64}>
                                    {statusData.map((d) => <Cell key={d.key} fill={d.color} />)}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </section>

                <section className="card p-5">
                    <h2 className="mb-4 text-base font-bold">Tasks by type</h2>
                    {typeData.length === 0 ? (
                        <p className="grid h-[280px] place-items-center text-sm text-ink-3">No tasks to chart yet.</p>
                    ) : (
                        <div className="flex flex-col items-center gap-4 sm:flex-row">
                            <div className="h-[220px] w-full sm:w-1/2" role="img" aria-label={`Tasks by type: ${typeData.map((d) => `${d.name} ${d.value}`).join(", ")}`}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={typeData} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="92%" paddingAngle={3} stroke="none">
                                            {typeData.map((d) => <Cell key={d.key} fill={d.color} />)}
                                        </Pie>
                                        <Tooltip content={<ChartTooltip />} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <ul className="w-full space-y-2 sm:w-1/2">
                                {typeData.map((d) => (
                                    <li key={d.key} className="flex items-center justify-between text-sm">
                                        <span className="flex items-center gap-2"><span className="size-3 rounded-full" style={{ background: d.color }} />{d.name}</span>
                                        <span className="font-semibold">{d.value}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </section>
            </div>

            <section className="card p-5">
                <h2 className="mb-4 text-base font-bold">Tasks by priority</h2>
                <ul className="space-y-4">
                    {priorityData.map((p) => (
                        <li key={p.key}>
                            <div className="mb-1.5 flex items-center justify-between text-sm">
                                <span className="font-medium">{p.name}</span>
                                <span className="text-ink-3">{p.value} task{p.value === 1 ? "" : "s"} · <span className={`font-semibold ${TONES[p.tone].text}`}>{p.percentage}%</span></span>
                            </div>
                            <ProgressBar value={p.percentage} tone={p.tone} />
                        </li>
                    ))}
                </ul>
            </section>
        </div>
    );
};

export default ProjectAnalytics;
