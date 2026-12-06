import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Plus, Search, FolderOpen, SearchX } from "lucide-react";
import ProjectCard from "../components/ProjectCard";
import CreateProjectDialog from "../components/CreateProjectDialog";
import { EmptyState, PageHeader } from "../components/ui";
import { PRIORITY, PROJECT_STATUS, optionsOf } from "../lib/constants";
import { usePermissions } from "../lib/hooks";

export default function Projects() {
    const projects = useSelector((state) => state?.workspace?.currentWorkspace?.projects || []);
    const { isAdmin } = usePermissions();

    const [searchTerm, setSearchTerm] = useState("");
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [filters, setFilters] = useState({ status: "ALL", priority: "ALL" });

    const filteredProjects = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return projects.filter((p) =>
            (!q || p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q)) &&
            (filters.status === "ALL" || p.status === filters.status) &&
            (filters.priority === "ALL" || p.priority === filters.priority)
        );
    }, [projects, searchTerm, filters]);

    const newProjectButton = isAdmin && <button onClick={() => setIsDialogOpen(true)} className="btn btn-primary"><Plus className="size-4" /> New project</button>;

    return (
        <div className="space-y-6">
            <PageHeader title="Projects" description="Manage and track your projects." actions={newProjectButton} />
            <CreateProjectDialog open={isDialogOpen} onClose={() => setIsDialogOpen(false)} />

            {projects.length > 0 && (
                <div className="flex flex-col gap-3 sm:flex-row">
                    <div className="relative w-full sm:max-w-sm">
                        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
                        <input type="search" aria-label="Search projects" onChange={(e) => setSearchTerm(e.target.value)} value={searchTerm} className="input pl-10" placeholder="Search projects" />
                    </div>
                    <select aria-label="Filter by status" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} className="input sm:!w-auto">
                        <option value="ALL">All statuses</option>
                        {optionsOf(PROJECT_STATUS).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <select aria-label="Filter by priority" value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })} className="input sm:!w-auto">
                        <option value="ALL">All priorities</option>
                        {optionsOf(PRIORITY).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                </div>
            )}

            {projects.length === 0 ? (
                <div className="card">
                    <EmptyState icon={FolderOpen} title="No projects yet" description={isAdmin ? "Create your first project to start planning." : "A workspace admin can create the first project."} action={newProjectButton || undefined} />
                </div>
            ) : filteredProjects.length === 0 ? (
                <div className="card">
                    <EmptyState icon={SearchX} tone="sun" title="No projects match" description="Try a different search or clear the filters."
                        action={<button className="btn btn-secondary" onClick={() => { setSearchTerm(""); setFilters({ status: "ALL", priority: "ALL" }); }}>Clear filters</button>} />
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                    {filteredProjects.map((project) => <ProjectCard key={project.id} project={project} />)}
                </div>
            )}
        </div>
    );
}
