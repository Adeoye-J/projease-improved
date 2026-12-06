import { useState, useEffect, useRef, useCallback } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useStableGetToken } from '../lib/hooks'
import { useDispatch, useSelector } from 'react-redux'
import { useAuth, useOrganizationList, CreateOrganization } from '@clerk/react'
import { fetchWorkspaces } from '../features/workspaceSlice'
import Navbar from '../components/Navbar'
import Sidebar from '../components/Sidebar'
import Logo from '../components/Logo'
import { ErrorState, FullScreenLoader } from '../components/ui'

// A new Clerk organization reaches our database through a webhook → Inngest job, so it can take a
// moment to show up. Poll briefly instead of leaving the user on a stale screen.
const SYNC_RETRIES = 8
const SYNC_DELAY_MS = 1500

const Layout = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)
    const { loading, initialized, error, workspaces } = useSelector((state) => state.workspace)
    const dispatch = useDispatch()
    const location = useLocation()
    const { isLoaded, isSignedIn } = useAuth()
    const getToken = useStableGetToken()
    const { userMemberships, isLoaded: orgsLoaded } = useOrganizationList({ userMemberships: true })
    const syncAttempts = useRef(0)

    const load = useCallback(() => dispatch(fetchWorkspaces({ getToken })), [dispatch, getToken])

    // First load of workspaces once we know who is signed in
    useEffect(() => {
        if (isLoaded && isSignedIn && !initialized && !loading) load()
    }, [isLoaded, isSignedIn, initialized, loading, load])

    // Clerk organizations the user belongs to that our database doesn't know yet
    const clerkOrgIds = orgsLoaded ? userMemberships.data?.map((m) => m.organization.id) ?? [] : []
    const missingOrg = initialized && clerkOrgIds.some((id) => !workspaces.some((w) => w.id === id))
    useEffect(() => {
        if (!missingOrg) { syncAttempts.current = 0; return }
        if (syncAttempts.current >= SYNC_RETRIES) return
        const timer = setTimeout(() => { syncAttempts.current += 1; load() }, SYNC_DELAY_MS)
        return () => clearTimeout(timer)
    }, [missingOrg, workspaces, load])

    // Close the mobile drawer when navigating
    useEffect(() => { setIsSidebarOpen(false) }, [location.pathname, location.search])

    if (!isLoaded || (isSignedIn && !initialized)) return <FullScreenLoader />

    if (!isSignedIn) {
        const redirect = encodeURIComponent(location.pathname + location.search)
        return <Navigate to={`/sign-in?redirect_url=${redirect}`} replace />
    }

    if (error && workspaces.length === 0) {
        return <ErrorState title="We couldn't load your workspaces" message={error} onRetry={load} />
    }

    // First-run: signed in but no workspace yet
    if (workspaces.length === 0) {
        return (
            <div className="grid min-h-screen place-items-center bg-canvas p-4">
                <div className="flex w-full max-w-md flex-col items-center gap-6 text-center">
                    <Logo />
                    <div>
                        <h1 className="text-2xl font-bold">Create your first workspace</h1>
                        <p className="mt-2 text-ink-3">A workspace is where your team's projects, tasks and members live.</p>
                    </div>
                    <CreateOrganization afterCreateOrganizationUrl="/dashboard" skipInvitationScreen />
                </div>
            </div>
        )
    }

    return (
        <div className="flex h-dvh overflow-hidden bg-canvas text-ink">
            <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
            <div className="flex min-w-0 flex-1 flex-col">
                <Navbar onMenuClick={() => setIsSidebarOpen(true)} />
                <main id="main" className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
                    <div className="mx-auto w-full max-w-6xl">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    )
}

export default Layout
