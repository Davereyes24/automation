import { useState, useEffect } from 'react';
import { Clock, CheckCircle2, FileText, ExternalLink, Users, AlertCircle, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface TeamRequest {
  id: string;
  status: 'active' | 'completed' | 'on_hold' | 'cancelled' | string;
  output_link: string | null;
  assigned_team_id?: string | null;
  created_at: string | null;
  updated_at: string | null;
  team: {
    id: string;
    name: string;
  } | null;
}

const statusConfig: Record<
  string,
  { label: string; color: string; icon: typeof Clock; canCancel?: boolean }
> = {
  active: { label: 'Requested', color: 'bg-yellow-100 text-yellow-800', icon: Clock, canCancel: true },
  on_hold: { label: 'On Hold', color: 'bg-muted text-muted-foreground', icon: FileText, canCancel: true },
  completed: { label: 'Completed', color: 'bg-accent/20 text-accent-foreground', icon: CheckCircle2 },
  cancelled: { label: 'Cancelled', color: 'bg-destructive/10 text-destructive', icon: AlertCircle },
};

type MyTeamRequestsProps = {
  refreshKey?: number;
};

export function MyTeamRequests({ refreshKey }: MyTeamRequestsProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [requests, setRequests] = useState<TeamRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    fetchMyRequests();

    // Subscribe to real-time updates (best-effort; we also refresh after submit)
    const channel = supabase
      .channel('my-team-requests')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'doing_projects',
          filter: `founder_id=eq.${user.id}`,
        },
        () => {
          fetchMyRequests();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, refreshKey]);

  const fetchMyRequests = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('doing_projects')
        .select(
          `
          id,
          status,
          output_link,
          assigned_team_id,
          created_at,
          updated_at,
          team:doing_teams!doing_projects_assigned_team_id_fkey(id, name)
        `
        )
        .eq('founder_id', user.id)
        .not('assigned_team_id', 'is', null)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setRequests((data as unknown as TeamRequest[]) || []);
    } catch (error) {
      console.error('Error fetching team requests:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelRequest = async (requestId: string) => {
    if (!user) return;

    setCancellingId(requestId);
    try {
      const { error } = await supabase
        .from('doing_projects')
        .update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('id', requestId)
        .eq('founder_id', user.id);

      if (error) throw error;

      toast({
        title: 'Request cancelled',
        description: 'Your request has been cancelled.',
      });

      fetchMyRequests();
    } catch (error) {
      console.error('Error cancelling request:', error);
      toast({
        title: 'Error',
        description:
          'Failed to cancel request. Please try again. ' +
          (error instanceof Error ? error.message : ''),
        variant: 'destructive',
      });
    } finally {
      setCancellingId(null);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent className="space-y-3">
          {[...Array(2)].map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (requests.length === 0) {
    return null; // Don't show section if no requests
  }

  return (
    <Card className="bg-card border rounded-2xl">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Users className="w-5 h-5 text-primary" />
          My Requests ({requests.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {requests.map((request) => {
          const config = statusConfig[request.status] || statusConfig.active;
          const StatusIcon = config.icon;
          const canCancel = !!config.canCancel;
          const when = request.created_at || request.updated_at;

          return (
            <div
              key={request.id}
              className="flex items-center justify-between p-4 bg-muted/30 rounded-xl border border-border/50 hover:border-border transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="p-2 rounded-lg bg-primary/10 shrink-0">
                  <Users className="w-4 h-4 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-foreground truncate">
                    {request.team?.name || 'Unknown Team'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {when
                      ? new Date(when).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {request.status === 'completed' && request.output_link && (
                  <a
                    href={request.output_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-sm text-primary hover:underline"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span className="hidden sm:inline">Output</span>
                  </a>
                )}
                <Badge className={cn('text-xs', config.color)}>
                  <StatusIcon className="w-3 h-3 mr-1" />
                  {config.label}
                </Badge>
                {canCancel && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    onClick={() => handleCancelRequest(request.id)}
                    disabled={cancellingId === request.id}
                  >
                    <X className="w-4 h-4" />
                    <span className="hidden sm:inline ml-1">Cancel</span>
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
