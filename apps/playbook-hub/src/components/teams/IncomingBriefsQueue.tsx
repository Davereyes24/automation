import { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp, User, Clock, Eye } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';

interface IncomingProject {
  id: string;
  title: string;
  brief_answers: Record<string, string>;
  created_at: string;
  founder_id: string;
  assigned_team_id: string;
  assigned_doer: string | null;
  team: {
    id: string;
    name: string;
    briefing_questions: { id: string; question: string }[];
  } | null;
  founder: {
    id: string;
    full_name: string | null;
    email: string;
  } | null;
}

interface TeamMember {
  id: string;
  user_id: string;
  user: {
    id: string;
    full_name: string | null;
    email: string;
  };
}

export function IncomingBriefsQueue() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<IncomingProject[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [expandedProject, setExpandedProject] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<IncomingProject | null>(null);
  const [assigningMember, setAssigningMember] = useState<string>('');
  const [isAssigning, setIsAssigning] = useState(false);

  useEffect(() => {
    if (profile) {
      fetchIncomingProjects();
      fetchTeamMembers();
    }
  }, [profile]);

  const fetchIncomingProjects = async () => {
    try {
      // Fetch projects where assigned_team_id matches a team the user leads
      // and assigned_doer is null (unassigned)
      const { data: teams } = await supabase
        .from('doing_teams')
        .select('id')
        .eq('team_leader_id', profile?.id);

      if (!teams?.length) {
        setProjects([]);
        setLoading(false);
        return;
      }

      const teamIds = teams.map(t => t.id);

      const { data, error } = await supabase
        .from('doing_projects')
        .select(`
          id,
          title,
          brief_answers,
          created_at,
          founder_id,
          assigned_team_id,
          assigned_doer,
          team:doing_teams(id, name, briefing_questions)
        `)
        .in('assigned_team_id', teamIds)
        .is('assigned_doer', null)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch founder profiles separately
      const projectsData = data || [];
      const founderIds = [...new Set(projectsData.map(p => p.founder_id).filter(Boolean))];
      
      let projectsWithFounders: IncomingProject[] = [];
      if (founderIds.length > 0) {
        const { data: founders } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', founderIds as string[]);
        
        const foundersMap = Object.fromEntries((founders || []).map(f => [f.id, f]));
        projectsWithFounders = projectsData.map(p => ({
          ...p,
          founder: p.founder_id ? foundersMap[p.founder_id] || null : null
        })) as unknown as IncomingProject[];
      } else {
        projectsWithFounders = projectsData.map(p => ({
          ...p,
          founder: null
        })) as unknown as IncomingProject[];
      }

      setProjects(projectsWithFounders);
    } catch (error) {
      console.error('Error fetching incoming projects:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTeamMembers = async () => {
    try {
      // Fetch members of teams the user leads
      const { data: teams } = await supabase
        .from('doing_teams')
        .select('id')
        .eq('team_leader_id', profile?.id);

      if (!teams?.length) return;

      const teamIds = teams.map(t => t.id);

      const { data, error } = await supabase
        .from('team_members')
        .select(`
          id,
          user_id,
          user:profiles(id, full_name, email)
        `)
        .in('team_id', teamIds);

      if (error) throw error;

      setTeamMembers((data || []) as unknown as TeamMember[]);
    } catch (error) {
      console.error('Error fetching team members:', error);
    }
  };

  const handleAssignMember = async () => {
    if (!selectedProject || !assigningMember) return;

    setIsAssigning(true);
    try {
      const { error } = await supabase
        .from('doing_projects')
        .update({ assigned_doer: assigningMember })
        .eq('id', selectedProject.id);

      if (error) throw error;

      toast({ title: 'Project assigned successfully!' });
      setSelectedProject(null);
      setAssigningMember('');
      fetchIncomingProjects();
    } catch (error) {
      console.error('Error assigning member:', error);
      toast({ title: 'Error assigning member', variant: 'destructive' });
    } finally {
      setIsAssigning(false);
    }
  };

  const toggleExpand = (projectId: string) => {
    setExpandedProject(prev => prev === projectId ? null : projectId);
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Incoming Briefs</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (projects.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Incoming Briefs</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-8">
            No incoming briefs to review
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Incoming Briefs</span>
            <Badge variant="secondary">{projects.length} pending</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {projects.map((project) => (
            <div
              key={project.id}
              className="border rounded-lg bg-card"
            >
              <div
                className="p-4 cursor-pointer flex items-center justify-between"
                onClick={() => toggleExpand(project.id)}
              >
                <div className="flex-1">
                  <h4 className="font-medium text-sm">{project.title}</h4>
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3" />
                      {project.founder?.full_name || project.founder?.email || 'Unknown'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDistanceToNow(new Date(project.created_at), { addSuffix: true })}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedProject(project);
                    }}
                  >
                    Assign
                  </Button>
                  {expandedProject === project.id ? (
                    <ChevronUp className="w-4 h-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-muted-foreground" />
                  )}
                </div>
              </div>

              {expandedProject === project.id && (
                <div className="px-4 pb-4 border-t pt-4 space-y-3">
                  <h5 className="text-sm font-medium flex items-center gap-2">
                    <Eye className="w-4 h-4" />
                    Brief Answers
                  </h5>
                  {Object.entries(project.brief_answers || {}).map(([key, value]) => {
                    const question = project.team?.briefing_questions?.find(q => q.id === key);
                    return (
                      <div key={key} className="text-sm">
                        <p className="text-muted-foreground text-xs">{question?.question || key}</p>
                        <p className="mt-0.5">{value || '-'}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Assignment Dialog */}
      <Dialog open={!!selectedProject} onOpenChange={() => setSelectedProject(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Team Member</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <p className="text-sm text-muted-foreground mb-2">
                Assign a team member to: <strong>{selectedProject?.title}</strong>
              </p>
            </div>

            <Select value={assigningMember} onValueChange={setAssigningMember}>
              <SelectTrigger>
                <SelectValue placeholder="Select a team member" />
              </SelectTrigger>
              <SelectContent>
                {teamMembers.map((member) => (
                  <SelectItem key={member.user_id} value={member.user_id}>
                    {member.user?.full_name || member.user?.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {teamMembers.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No team members found. Add members to your team first.
              </p>
            )}

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setSelectedProject(null)}
              >
                Cancel
              </Button>
              <Button
                variant="accent"
                className="flex-1"
                onClick={handleAssignMember}
                disabled={!assigningMember || isAssigning}
              >
                Assign Member
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
