import { useEffect } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { CreditCardIcon, FolderKanbanIcon, LayoutDashboardIcon, UsersIcon, XIcon } from 'lucide-react'
import { usePermissions } from '../lib/hooks'
import MyTasksSidebar from './MyTasksSidebar'
import ProjectSidebar from './ProjectsSidebar'
import WorkspaceDropdown from './WorkspaceDropdown'
import Logo from './Logo'
import { cx } from './ui'

const menuItems = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboardIcon },
    { name: 'Projects', href: '/projects', icon: FolderKanbanIcon },
    { name: 'Team', href: '/team', icon: UsersIcon },
]
const adminItems = [{ name: 'Billing', href: '/billing', icon: CreditCardIcon }]

// Dark navigation rail on desktop; slide-in drawer with a backdrop below 1024px
const Sidebar = ({ isOpen, onClose }) => {
    const { isAdmin } = usePermissions()
    const items = isAdmin ? [...menuItems, ...adminItems] : menuItems
    useEffect(() => {
        if (!isOpen) return
        const onKey = (e) => { if (e.key === 'Escape') onClose() }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
    }, [isOpen, onClose])

    return (
        <>
            {isOpen && <div className="anim-fade fixed inset-0 z-30 bg-ink/50 backdrop-blur-sm lg:hidden" onClick={onClose} aria-hidden="true" />}

            <aside
                aria-label="Main navigation"
                className={cx(
                    'fixed inset-y-0 left-0 z-40 flex w-[17.5rem] max-w-[85vw] flex-col bg-side text-white transition-transform duration-200 lg:static lg:z-auto lg:max-w-none lg:translate-x-0',
                    isOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full',
                )}
            >
                <div className="flex items-center justify-between px-5 pt-5">
                    <Link to="/dashboard" aria-label="Projease dashboard"><Logo textClassName="text-white" /></Link>
                    <button onClick={onClose} className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white lg:hidden" aria-label="Close menu"><XIcon className="size-5" /></button>
                </div>

                <WorkspaceDropdown />

                <div className="no-scrollbar flex-1 overflow-y-auto px-3 pb-6">
                    <nav className="space-y-1">
                        {items.map((item) => (
                            <NavLink
                                key={item.name}
                                to={item.href}
                                className={({ isActive }) => cx(
                                    'relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                                    isActive ? 'bg-white/10 text-white' : 'text-white/65 hover:bg-white/5 hover:text-white',
                                )}
                            >
                                {({ isActive }) => (
                                    <>
                                        {isActive && <span className="absolute -left-3 top-1.5 bottom-1.5 w-1 rounded-r-full bg-lime" aria-hidden="true" />}
                                        <item.icon className="size-[18px]" />
                                        {item.name}
                                    </>
                                )}
                            </NavLink>
                        ))}
                    </nav>

                    <MyTasksSidebar />
                    <ProjectSidebar />
                </div>
            </aside>
        </>
    )
}

export default Sidebar
