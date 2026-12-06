import { useEffect, useState } from 'react'
import { MenuIcon, MoonIcon, SearchIcon, SunIcon } from 'lucide-react'
import { useDispatch, useSelector } from 'react-redux'
import { UserButton } from '@clerk/react'
import { toggleTheme } from '../features/themeSlice'
import { usePermissions } from '../lib/hooks'
import { Badge } from './ui'
import NotificationBell from './NotificationBell'
import SearchPalette from './SearchPalette'

const Navbar = ({ onMenuClick }) => {
    const dispatch = useDispatch()
    const theme = useSelector((state) => state.theme.theme)
    const workspace = useSelector((state) => state.workspace.currentWorkspace)
    const { role } = usePermissions()
    const [searchOpen, setSearchOpen] = useState(false)
    const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

    // Ctrl/Cmd+K opens search from anywhere in the app
    useEffect(() => {
        const onKey = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen((o) => !o) }
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
    }, [])

    // No backdrop-filter on the header: it would make the header the containing block for fixed-position
    // children (the notification panel on phones), trapping them inside its 64px height.
    return (
        <header className="relative z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-4 sm:px-6 lg:px-10">
            <div className="flex min-w-0 items-center gap-3">
                <button onClick={onMenuClick} className="btn btn-ghost !p-2 lg:hidden" aria-label="Open menu">
                    <MenuIcon className="size-5" />
                </button>
                <div className="flex min-w-0 items-center gap-2.5">
                    <span className="truncate font-display text-lg font-bold">{workspace?.name}</span>
                    {role && <Badge tone={role === 'ADMIN' ? 'iris' : 'slate'} className="hidden sm:inline-flex">{role === 'ADMIN' ? 'Admin' : 'Member'}</Badge>}
                </div>
            </div>

            <div className="flex items-center gap-2">
                <button onClick={() => setSearchOpen(true)} className="btn btn-secondary !p-2 md:!px-3" aria-label="Search (Ctrl or Command + K)">
                    <SearchIcon className="size-4" />
                    <span className="hidden text-ink-3 md:inline">Search</span>
                    <kbd className="hidden rounded border border-line px-1.5 text-[11px] font-semibold text-ink-3 md:inline">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
                </button>
                <NotificationBell />
                <button
                    onClick={() => dispatch(toggleTheme())}
                    className="btn btn-secondary !p-2"
                    aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
                    title={theme === 'light' ? 'Dark theme' : 'Light theme'}
                >
                    {theme === 'light' ? <MoonIcon className="size-4" /> : <SunIcon className="size-4 text-sun" />}
                </button>
                <UserButton />
            </div>
            <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
        </header>
    )
}

export default Navbar
