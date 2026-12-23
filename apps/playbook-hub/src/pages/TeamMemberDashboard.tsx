import { Navigate } from 'react-router-dom';
import { FolderOpen } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/layout/PageHeader';
import { MyAssignedProjects } from '@/components/teams/MyAssignedProjects';

export default function TeamMemberDashboard() {
  const { user, profile, loading: authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  // Only allow doing_team members and admins
  if (profile?.role !== 'doing_team' && profile?.role !== 'admin') {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <Card className="max-w-md">
          <CardContent className="p-6 text-center space-y-3">
            <FolderOpen className="w-12 h-12 text-muted-foreground mx-auto" />
            <div>
              <h2 className="text-xl font-bold text-foreground mb-2">Team Member Access Required</h2>
              <p className="text-muted-foreground">
                This page is for doing team members. To view/cancel your team requests and open completed outputs,
                go to <strong>Doing Teams</strong>.
              </p>
            </div>
            <div className="flex justify-center">
              <a
                href="/teams"
                className="inline-flex items-center justify-center h-10 px-4 rounded-md bg-primary text-primary-foreground"
              >
                Go to Doing Teams
              </a>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6">
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            <FolderOpen className="w-6 h-6 text-primary" />
            My Team Projects
          </span>
        }
        subtitle="View and manage projects assigned to you by team leaders"
        className="mb-6"
      />

      <MyAssignedProjects />
    </div>
  );
}
