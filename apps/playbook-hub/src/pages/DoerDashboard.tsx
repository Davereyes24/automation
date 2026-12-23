import { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { ClipboardList, Clock, CheckCircle2, FileText, ExternalLink, User, Bell } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/layout/PageHeader';
import { cn } from '@/lib/utils';
import { PlaybookModal } from '@/components/kanban/PlaybookModal';
import { useToast } from '@/hooks/use-toast';
import type { Database } from '@/integrations/supabase/types';

type PlaybookStatus = Database['public']['Enums']['playbook_status'];

interface AssignedPlaybook {
  id: string;
  status: PlaybookStatus;
  brief_content: Record<string, string> | null;
  output_link: string | null;
  created_at: string | null;
  updated_at: string | null;
  founder: {
    id: string;
    full_name: string | null;
    email: string;
  } | null;
  playbook: {
    id: string;
    title: string;
    description: string | null;
  } | null;
}

const statusConfig: Record<PlaybookStatus, { label: string; color: string; icon: typeof Clock }> = {
  to_be_briefed: { label: 'Awaiting Brief', color: 'bg-muted text-muted-foreground', icon: Clock },
  awaiting_brief: { label: 'Awaiting Brief', color: 'bg-yellow-100 text-yellow-800', icon: Clock },
  briefed_underway: { label: 'In Progress', color: 'bg-primary/10 text-primary', icon: ClipboardList },
  completed: { label: 'Completed', color: 'bg-accent/20 text-accent-foreground', icon: CheckCircle2 },
};

export default function DoerDashboard() {
  const { user, profile, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [playbooks, setPlaybooks] = useState<AssignedPlaybook[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlaybook, setSelectedPlaybook] = useState<AssignedPlaybook | null>(null);

  useEffect(() => {
    if (user && (profile?.role === 'doer' || profile?.role === 'doing_team' || profile?.role === 'admin')) {
      fetchAssignedPlaybooks();
    }
  }, [user, profile]);

  // Real-time subscription for playbook updates
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('doer-playbooks-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_playbooks',
          filter: `assigned_doer=eq.${user.id}`,
        },
        (payload) => {
          console.log('Realtime update:', payload);
          
          if (payload.eventType === 'INSERT') {
            // New playbook assigned - refresh to get full data with joins
            fetchAssignedPlaybooks();
            toast({
              title: 'New assignment!',
              description: 'A new playbook has been assigned to you.',
            });
          } else if (payload.eventType === 'UPDATE') {
            const newData = payload.new as { id: string; status: PlaybookStatus; brief_content: unknown };
            
            // Check if a brief was just submitted (status changed to briefed_underway)
            if (newData.status === 'briefed_underway' && newData.brief_content) {
              toast({
                title: 'Brief received!',
                description: 'A founder has submitted a brief for you to work on.',
              });
            }
            
            // Refresh to get updated data
            fetchAssignedPlaybooks();
          } else if (payload.eventType === 'DELETE') {
            // Remove from local state
            setPlaybooks(prev => prev.filter(p => p.id !== (payload.old as { id: string }).id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, toast]);

  const fetchAssignedPlaybooks = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('user_playbooks')
        .select(`
          id,
          status,
          brief_content,
          output_link,
          created_at,
          updated_at,
          founder:profiles!user_playbooks_user_id_fkey(id, full_name, email),
          playbook:master_playbooks(id, title, description)
        `)
        .eq('assigned_doer', user.id)
        .order('updated_at', { ascending: false });

      if (error) throw error;
      setPlaybooks((data as unknown as AssignedPlaybook[]) || []);

      // Mark all unread playbooks as viewed
      if (data && data.length > 0) {
        const playbookIds = data.map((p: { id: string }) => p.id);
        await supabase
          .from('user_playbooks')
          .update({ doer_viewed_at: new Date().toISOString() })
          .in('id', playbookIds)
          .is('doer_viewed_at', null);
      }
    } catch (error) {
      console.error('Error fetching assigned playbooks:', error);
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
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

  if (profile?.role !== 'doer' && profile?.role !== 'doing_team' && profile?.role !== 'admin') {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <Card className="max-w-md">
          <CardContent className="p-6 text-center">
            <ClipboardList className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-bold text-foreground mb-2">Doer Access Required</h2>
            <p className="text-muted-foreground">
              This dashboard is only available to doers and team members.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const stats = {
    total: playbooks.length,
    awaitingBrief: playbooks.filter(p => p.status === 'to_be_briefed' || p.status === 'awaiting_brief').length,
    inProgress: playbooks.filter(p => p.status === 'briefed_underway').length,
    completed: playbooks.filter(p => p.status === 'completed').length,
  };

  const groupedPlaybooks = {
    inProgress: playbooks.filter(p => p.status === 'briefed_underway'),
    awaitingBrief: playbooks.filter(p => p.status === 'to_be_briefed' || p.status === 'awaiting_brief'),
    completed: playbooks.filter(p => p.status === 'completed'),
  };

  return (
    <div className="p-4 lg:p-6">
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-primary" />
            My Assignments
          </span>
        }
        subtitle="View and manage all playbooks assigned to you"
        className="mb-6"
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <ClipboardList className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stats.total}</p>
                <p className="text-xs text-muted-foreground">Total Assigned</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-yellow-100">
                <Clock className="w-5 h-5 text-yellow-800" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stats.awaitingBrief}</p>
                <p className="text-xs text-muted-foreground">Awaiting Brief</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <FileText className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stats.inProgress}</p>
                <p className="text-xs text-muted-foreground">In Progress</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-accent/20">
                <CheckCircle2 className="w-5 h-5 text-accent-foreground" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stats.completed}</p>
                <p className="text-xs text-muted-foreground">Completed</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : playbooks.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <ClipboardList className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No assignments yet</h3>
            <p className="text-muted-foreground">
              You'll see playbooks here once founders submit briefs for you to work on.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {/* In Progress Section */}
          {groupedPlaybooks.inProgress.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" />
                In Progress ({groupedPlaybooks.inProgress.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {groupedPlaybooks.inProgress.map((playbook) => (
                  <PlaybookCard
                    key={playbook.id}
                    playbook={playbook}
                    onClick={() => setSelectedPlaybook(playbook)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Awaiting Brief Section */}
          {groupedPlaybooks.awaitingBrief.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-yellow-600" />
                Awaiting Brief ({groupedPlaybooks.awaitingBrief.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {groupedPlaybooks.awaitingBrief.map((playbook) => (
                  <PlaybookCard
                    key={playbook.id}
                    playbook={playbook}
                    onClick={() => setSelectedPlaybook(playbook)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Completed Section */}
          {groupedPlaybooks.completed.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-accent-foreground" />
                Completed ({groupedPlaybooks.completed.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {groupedPlaybooks.completed.map((playbook) => (
                  <PlaybookCard
                    key={playbook.id}
                    playbook={playbook}
                    onClick={() => setSelectedPlaybook(playbook)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Playbook Modal */}
      {selectedPlaybook && selectedPlaybook.playbook && (
        <PlaybookModal
          userPlaybook={{
            id: selectedPlaybook.id,
            user_id: selectedPlaybook.founder?.id || '',
            playbook_id: selectedPlaybook.playbook.id,
            status: selectedPlaybook.status,
            brief_content: selectedPlaybook.brief_content,
            output_link: selectedPlaybook.output_link,
            assigned_doer: user.id,
            created_at: selectedPlaybook.created_at,
            updated_at: selectedPlaybook.updated_at,
            founder_rating: null,
            founder_feedback: null,
            playbook: {
              id: selectedPlaybook.playbook.id,
              title: selectedPlaybook.playbook.title,
              description: selectedPlaybook.playbook.description,
              video_url: null,
              default_blueprint_step: null,
              is_recommended_for: null,
              created_at: null,
              updated_at: null,
            },
          }}
          userRole="doer"
          open={!!selectedPlaybook}
          onOpenChange={(open) => !open && setSelectedPlaybook(null)}
          onUpdate={fetchAssignedPlaybooks}
        />
      )}
    </div>
  );
}

interface PlaybookCardProps {
  playbook: AssignedPlaybook;
  onClick: () => void;
}

function PlaybookCard({ playbook, onClick }: PlaybookCardProps) {
  const config = statusConfig[playbook.status];
  const StatusIcon = config.icon;

  return (
    <Card 
      className="cursor-pointer transition-all hover:shadow-lg hover:border-primary/30"
      onClick={onClick}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <h3 className="font-semibold text-foreground line-clamp-1">
            {playbook.playbook?.title || 'Unknown Playbook'}
          </h3>
          <Badge className={cn('shrink-0 text-xs', config.color)}>
            <StatusIcon className="w-3 h-3 mr-1" />
            {config.label}
          </Badge>
        </div>

        {playbook.playbook?.description && (
          <p className="text-sm text-muted-foreground line-clamp-2 mb-4">
            {playbook.playbook.description}
          </p>
        )}

        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <User className="w-4 h-4" />
          <span className="truncate">
            {playbook.founder?.full_name || playbook.founder?.email || 'Unknown Founder'}
          </span>
        </div>

        {playbook.output_link && (
          <div className="mt-3 pt-3 border-t border-border">
            <a 
              href={playbook.output_link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-primary hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              <ExternalLink className="w-4 h-4" />
              View Output
            </a>
          </div>
        )}

        <p className="text-xs text-muted-foreground mt-3">
          Updated {playbook.updated_at ? new Date(playbook.updated_at).toLocaleDateString() : 'N/A'}
        </p>
      </CardContent>
    </Card>
  );
}
