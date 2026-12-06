import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ChevronRightIcon, SettingsIcon, ListChecksIcon, ChartColumnIcon, CalendarIcon, ArrowRightIcon, Columns3Icon, ActivityIcon } from 'lucide-react';
import { useSelector } from 'react-redux';
import { PROJECT_STATUS, TONES } from '../lib/constants';
import { cx } from './ui';

const subItems = (projectId) => [
    { title: 'Tasks', icon: ListChecksIcon, url: `/projectsDetail?id=${projectId}&tab=tasks` },
    { title: 'Board', icon: Columns3Icon, url: `/projectsDetail?id=${projectId}&tab=board` },
    { title: 'Calendar', icon: CalendarIcon, url: `/projectsDetail?id=${projectId}&tab=calendar` },
    { title: 'Analytics', icon: ChartColumnIcon, url: `/projectsDetail?id=${projectId}&tab=analytics` },
    { title: 'Activity', icon: ActivityIcon, url: `/projectsDetail?id=${projectId}&tab=activity` },
    { title: 'Settings', icon: SettingsIcon, url: `/projectsDetail?id=${projectId}&tab=settings` },
];

const ProjectSidebar = () => {
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const projects = useSelector((state) => state?.workspace?.currentWorkspace?.projects || []);

    const activeProjectId = location.pathname === '/projectsDetail' ? searchParams.get('id') : null;
    const [expanded, setExpanded] = useState(() => new Set(activeProjectId ? [activeProjectId] : []));

    const toggleProject = (id) => setExpanded((prev) => {
        const next = new Set(prev);
        next.has(id) ? next.delete(id) : next.add(id);
        return next;
    });

    return (
        <section className="mt-6" aria-label="Projects">
            <div className="flex items-center justify-between px-3 pb-1">
                <h3 className="text-xs font-semibold text-white/50">Projects</h3>
                <Link to="/projects" className="grid size-6 place-items-center rounded-md text-white/50 hover:bg-white/10 hover:text-white" aria-label="View all projects">
                    <ArrowRightIcon className="size-3.5" />
                </Link>
            </div>

            {projects.length === 0 && <p className="px-3 py-2 text-xs text-white/40">No projects yet</p>}

            <div className="space-y-0.5">
                {projects.map((project) => {
                    const isOpen = expanded.has(project.id) || activeProjectId === project.id;
                    const tone = PROJECT_STATUS[project.status]?.tone || 'slate';
                    return (
                        <div key={project.id}>
                            <button
                                onClick={() => toggleProject(project.id)}
                                aria-expanded={isOpen}
                                className={cx('flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors', activeProjectId === project.id ? 'text-white' : 'text-white/70 hover:bg-white/5 hover:text-white')}
                            >
                                <ChevronRightIcon className={cx('size-3.5 shrink-0 text-white/40 transition-transform', isOpen && 'rotate-90')} />
                                <span className={cx('size-2 shrink-0 rounded-full', TONES[tone].dot)} title={PROJECT_STATUS[project.status]?.label} />
                                <span className="truncate">{project.name}</span>
                            </button>

                            {isOpen && (
                                <div className="ml-[1.35rem] mt-0.5 space-y-0.5 border-l border-white/10 pl-2">
                                    {subItems(project.id).map((item) => {
                                        const isActive = activeProjectId === project.id && searchParams.get('tab') === item.title.toLowerCase();
                                        return (
                                            <Link key={item.title} to={item.url} className={cx('flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors', isActive ? 'bg-brand/30 text-white' : 'text-white/55 hover:bg-white/5 hover:text-white')}>
                                                <item.icon className="size-3.5" />
                                                {item.title}
                                            </Link>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </section>
    );
};

export default ProjectSidebar;
