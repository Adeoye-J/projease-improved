import { useMemo, useState } from 'react';
import { CheckSquareIcon, ChevronRightIcon } from 'lucide-react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { useAuth } from '@clerk/react';
import { TASK_STATUS, TONES } from '../lib/constants';
import { cx } from './ui';

function MyTasksSidebar() {
    const { userId } = useAuth();
    const currentWorkspace = useSelector((state) => state.workspace.currentWorkspace);
    const [showMyTasks, setShowMyTasks] = useState(false);

    const myTasks = useMemo(
        () => (currentWorkspace?.projects ?? []).flatMap((project) => project.tasks.filter((task) => task.assigneeId === userId)),
        [currentWorkspace, userId]
    );

    return (
        <section className="mt-6" aria-label="My tasks">
            <button
                onClick={() => setShowMyTasks((prev) => !prev)}
                aria-expanded={showMyTasks}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-white/70 transition-colors hover:bg-white/5 hover:text-white"
            >
                <span className="flex items-center gap-3 text-sm font-medium">
                    <CheckSquareIcon className="size-[18px]" />
                    My tasks
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/80">{myTasks.length}</span>
                </span>
                <ChevronRightIcon className={cx('size-4 text-white/40 transition-transform', showMyTasks && 'rotate-90')} />
            </button>

            {showMyTasks && (
                <div className="mt-1 max-h-60 space-y-0.5 overflow-y-auto pl-2">
                    {myTasks.length === 0 ? (
                        <p className="px-3 py-2 text-xs text-white/40">Nothing assigned to you</p>
                    ) : (
                        myTasks.map((task) => (
                            <Link key={task.id} to={`/taskDetails?projectId=${task.projectId}&taskId=${task.id}`} className="flex items-center gap-2.5 rounded-md px-3 py-1.5 text-white/70 transition-colors hover:bg-white/5 hover:text-white">
                                <span className={cx('size-2 shrink-0 rounded-full', TONES[TASK_STATUS[task.status]?.tone || 'slate'].dot)} />
                                <span className="min-w-0">
                                    <span className="block truncate text-[13px]">{task.title}</span>
                                    <span className="block text-[11px] text-white/45">{TASK_STATUS[task.status]?.label}</span>
                                </span>
                            </Link>
                        ))
                    )}
                </div>
            )}
        </section>
    );
}

export default MyTasksSidebar;
