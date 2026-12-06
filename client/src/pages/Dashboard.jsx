import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useUser } from '@clerk/react'
import StatsGrid from '../components/StatsGrid'
import ProjectOverview from '../components/ProjectOverview'
import RecentActivity from '../components/RecentActivity'
import TasksSummary from '../components/TasksSummary'
import CreateProjectDialog from '../components/CreateProjectDialog'
import { PageHeader } from '../components/ui'
import { usePermissions } from '../lib/hooks'

const Dashboard = () => {
    const { user } = useUser()
    const { isAdmin } = usePermissions()
    const [isDialogOpen, setIsDialogOpen] = useState(false)

    return (
        <div className="space-y-8">
            <PageHeader
                title={`Welcome back, ${user?.firstName || user?.fullName || 'there'}`}
                description="Here's what's happening across your projects today."
                actions={isAdmin && <button onClick={() => setIsDialogOpen(true)} className="btn btn-primary"><Plus className="size-4" /> New project</button>}
            />
            <CreateProjectDialog open={isDialogOpen} onClose={() => setIsDialogOpen(false)} />

            <StatsGrid />

            <div className="grid items-start gap-6 lg:grid-cols-3">
                <div className="min-w-0 space-y-6 lg:col-span-2">
                    <ProjectOverview onCreateProject={() => setIsDialogOpen(true)} />
                    <RecentActivity />
                </div>
                <TasksSummary />
            </div>
        </div>
    )
}

export default Dashboard
