import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { KanbanBoard } from '@/components/kanban/KanbanBoard';
import { CompletedDeliverables } from '@/components/dashboard/CompletedDeliverables';
import { Skeleton } from '@/components/ui/skeleton';

export default function Dashboard() {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-3 gap-6">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return (
    <div className="flex flex-col gap-6">
      <KanbanBoard selectedStep={null} />
      {/* Show completed deliverables section for founders */}
      {profile?.role === 'founder' && (
        <div className="px-4 lg:px-6 pb-6">
          <CompletedDeliverables />
        </div>
      )}
    </div>
  );
}
