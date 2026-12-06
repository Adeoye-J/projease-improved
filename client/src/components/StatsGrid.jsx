import { useMemo } from "react";
import { FolderOpen, CheckCircle2, UserCheck, AlertTriangle } from "lucide-react";
import { useSelector } from "react-redux";
import { useAuth } from "@clerk/react";
import { isOverdue } from "../lib/dates";
import { StatTile } from "./ui";

export default function StatsGrid() {
    const { userId } = useAuth();
    const currentWorkspace = useSelector((state) => state?.workspace?.currentWorkspace || null);

    const stats = useMemo(() => {
        const projects = currentWorkspace?.projects ?? [];
        const tasks = projects.flatMap((p) => p.tasks);
        return {
            totalProjects: projects.length,
            completedProjects: projects.filter((p) => p.status === "COMPLETED").length,
            myTasks: tasks.filter((t) => t.assigneeId === userId).length,
            overdue: tasks.filter(isOverdue).length,
        };
    }, [currentWorkspace, userId]);

    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile icon={FolderOpen} tone="iris" label="Total projects" value={stats.totalProjects} hint={`in ${currentWorkspace?.name ?? "this workspace"}`} />
            <StatTile icon={CheckCircle2} tone="mint" label="Completed projects" value={stats.completedProjects} hint={`of ${stats.totalProjects} total`} />
            <StatTile icon={UserCheck} tone="sky" label="My tasks" value={stats.myTasks} hint="assigned to me" />
            <StatTile icon={AlertTriangle} tone="coral" label="Overdue tasks" value={stats.overdue} hint={stats.overdue ? "need attention" : "all caught up"} />
        </div>
    );
}
