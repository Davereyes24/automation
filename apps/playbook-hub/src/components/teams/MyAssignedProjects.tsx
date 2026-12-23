import { useState, useEffect } from 'react';
import { ClipboardList, Clock, CheckCircle2, Eye, ExternalLink, User, FolderOpen, UserPlus, UserMinus, XCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';

interface AssignedProject {
  id: string;
  title: string;
  status: string;
  brief_answers: Record<string, string>;
  output_link: string | null;
  created_at: string;
  updated_at: string;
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
  assignedMember?: {
    id: string;
    full_name: string | null;
    email: string;
  } | null;
}

interface TeamMember {
  id: string;
  user_id: string;
  team_id: string;
  user: {
    id: string;
    full_name: string | null;
    email: string;
  };
}

const statusConfig = {
  active: { label: 'Active', color: 'bg-primary/10 text-primary', icon: ClipboardList },
  completed: { label: 'Completed', color: 'bg-accent/20 text-accent-foreground', icon: CheckCircle2 },
  on_hold: { label: 'On Hold', color: 'bg-yellow-100 text-yellow-800', icon: Clock },
  cancelled: { label: 'Cancelled', color: 'bg-muted text-muted-foreground', icon: Clock },
};

export function MyAssignedProjects() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<AssignedProject[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [ledTeamIds, setLedTeamIds] = useState<string[]>([]);
  const [selectedProject, setSelectedProject] = useState<AssignedProject | null>(null);
  const [assignProjectModal, setAssignProjectModal] = useState<AssignedProject | null>(null);
  const [selectedMember, setSelectedMember] = useState<string>('');
  const [outputLink, setOutputLink] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const isTeamLeader = profile?.role === 'doing_team' || profile?.role === 'admin';

  useEffect(() => {
    if (user) {
      fetchAssignedProjects();
      if (isTeamLeader) {
        fetchTeamMembers();
      }
    }
  }, [user, isTeamLeader]);

  const fetchTeamMembers = async () => {
    if (!user) return;
    try {
      // Fetch teams the user leads
      const { data: teams } = await supabase
        .from('doing_teams')
        .select('id')
        .eq('team_leader_id', user.id);

      if (!teams?.length) return;

      const teamIds = teams.map(t => t.id);
      setLedTeamIds(teamIds);

      const { data, error } = await supabase
        .from('team_members')
        .select(`
          id,
          user_id,
          team_id,
          user:profiles(id, full_name, email)
        `)
        .in('team_id', teamIds);

      if (error) throw error;

      setTeamMembers((data || []) as unknown as TeamMember[]);
    } catch (error) {
      console.error('Error fetching team members:', error);
    }
  };

  const fetchAssignedProjects = async () => {
    if (!user) return;

    try {
      // Fetch projects assigned directly to the user
      const { data: directProjects, error: directError } = await supabase
        .from('doing_projects')
        .select(`
          id,
          title,
          status,
          brief_answers,
          output_link,
          created_at,
          updated_at,
          founder_id,
          assigned_team_id,
          assigned_doer,
          team:doing_teams(id, name, briefing_questions)
        `)
        .eq('assigned_doer', user.id)
        .order('updated_at', { ascending: false });

      if (directError) throw directError;

      // Get founder profiles separately
      const founderIds = [...new Set((directProjects || []).map(p => p.founder_id).filter(Boolean))];
      let foundersMap: Record<string, { id: string; full_name: string | null; email: string }> = {};
      
      if (founderIds.length > 0) {
        const { data: founders } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', founderIds);
        
        if (founders) {
          foundersMap = Object.fromEntries(founders.map(f => [f.id, f]));
        }
      }

      // Also fetch projects assigned to teams the user leads
      const { data: ledTeams } = await supabase
        .from('doing_teams')
        .select('id')
        .eq('team_leader_id', user.id);

      let teamProjectsRaw: Array<{
        id: string;
        title: string;
        status: string;
        brief_answers: Record<string, string>;
        output_link: string | null;
        created_at: string;
        updated_at: string;
        founder_id: string;
        assigned_team_id: string;
        assigned_doer: string | null;
        team: { id: string; name: string; briefing_questions: { id: string; question: string }[] } | null;
      }> = [];
      
      if (ledTeams && ledTeams.length > 0) {
        const teamIds = ledTeams.map(t => t.id);
        const { data: teamProjectsData, error: teamError } = await supabase
          .from('doing_projects')
          .select(`
            id,
            title,
            status,
            brief_answers,
            output_link,
            created_at,
            updated_at,
            founder_id,
            assigned_team_id,
            assigned_doer,
            team:doing_teams(id, name, briefing_questions)
          `)
          .in('assigned_team_id', teamIds)
          .order('updated_at', { ascending: false });

        if (teamError) throw teamError;
        teamProjectsRaw = (teamProjectsData || []) as typeof teamProjectsRaw;

        // Also fetch founders for team projects
        const teamFounderIds = [...new Set(teamProjectsRaw.map(p => p.founder_id).filter(Boolean))];
        if (teamFounderIds.length > 0) {
          const { data: teamFounders } = await supabase
            .from('profiles')
            .select('id, full_name, email')
            .in('id', teamFounderIds);
          
          if (teamFounders) {
            teamFounders.forEach(f => {
              foundersMap[f.id] = f;
            });
          }
        }
      }

      // Fetch assigned member profiles for all projects
      const allProjectsRaw = [...(directProjects || []), ...teamProjectsRaw];
      const assignedDoerIds = [...new Set(allProjectsRaw.map(p => p.assigned_doer).filter(Boolean))];
      let assignedMembersMap: Record<string, { id: string; full_name: string | null; email: string }> = {};
      
      if (assignedDoerIds.length > 0) {
        const { data: assignedMembers } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', assignedDoerIds as string[]);
        
        if (assignedMembers) {
          assignedMembersMap = Object.fromEntries(assignedMembers.map(m => [m.id, m]));
        }
      }

      // Merge direct and team projects, adding founder and assigned member info
      const directWithFounders = (directProjects || []).map(p => ({
        ...p,
        founder: p.founder_id ? foundersMap[p.founder_id] || null : null,
        assignedMember: p.assigned_doer ? assignedMembersMap[p.assigned_doer] || null : null
      }));

      const teamWithFounders = teamProjectsRaw.map(p => ({
        ...p,
        founder: p.founder_id ? foundersMap[p.founder_id] || null : null,
        assignedMember: p.assigned_doer ? assignedMembersMap[p.assigned_doer] || null : null
      }));

      // Merge and deduplicate projects
      const allProjects = [...directWithFounders, ...teamWithFounders] as unknown as AssignedProject[];
      const uniqueProjects = allProjects.filter((project, index, self) =>
        index === self.findIndex(p => p.id === project.id)
      );

      // Sort by updated_at
      uniqueProjects.sort((a, b) => 
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );

      setProjects(uniqueProjects);
    } catch (error) {
      console.error('Error fetching assigned projects:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkComplete = async () => {
    if (!selectedProject) return;

    setIsSubmitting(true);
    try {
      const updateData: Record<string, unknown> = {
        status: 'completed',
        updated_at: new Date().toISOString(),
        output_link: outputLink || null,
      };

      const { error } = await supabase
        .from('doing_projects')
        .update(updateData)
        .eq('id', selectedProject.id);

      if (error) throw error;

      // Send email notification to founder
      try {
        await supabase.functions.invoke('send-completion-email', {
          body: {
            type: 'UPDATE',
            table: 'doing_projects',
            record: {
              id: selectedProject.id,
              title: selectedProject.title,
              output_link: outputLink || null,
              status: 'completed',
              founder_id: selectedProject.founder_id,
              updated_at: new Date().toISOString(),
            },
            old_record: {
              status: selectedProject.status,
            },
          },
        });
      } catch (emailError) {
        console.error('Error sending completion email:', emailError);
        // Don't fail the whole operation if email fails
      }

      toast({ 
        title: 'Project marked as completed!',
        description: 'The founder has been notified via email.'
      });
      setSelectedProject(null);
      setOutputLink('');
      fetchAssignedProjects();
    } catch (error) {
      console.error('Error updating project:', error);
      toast({ title: 'Error updating project', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelProject = async () => {
    if (!selectedProject) return;

    setIsCancelling(true);
    try {
      const { error } = await supabase
        .from('doing_projects')
        .update({
          status: 'cancelled',
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedProject.id);

      if (error) throw error;

      toast({
        title: 'Project cancelled',
        description: 'The project has been cancelled.',
      });
      setSelectedProject(null);
      fetchAssignedProjects();
    } catch (error) {
      console.error('Error cancelling project:', error);
      toast({ title: 'Error cancelling project', variant: 'destructive' });
    } finally {
      setIsCancelling(false);
    }
  };

  const handleAssignMember = async () => {
    if (!assignProjectModal || !selectedMember) return;

    setIsAssigning(true);
    try {
      const { error } = await supabase
        .from('doing_projects')
        .update({ 
          assigned_doer: selectedMember,
          updated_at: new Date().toISOString()
        })
        .eq('id', assignProjectModal.id);

      if (error) throw error;

      toast({ title: 'Team member assigned successfully!' });
      setAssignProjectModal(null);
      setSelectedMember('');
      fetchAssignedProjects();
    } catch (error) {
      console.error('Error assigning member:', error);
      toast({ title: 'Error assigning member', variant: 'destructive' });
    } finally {
      setIsAssigning(false);
    }
  };

  const handleUnassignMember = async () => {
    if (!assignProjectModal) return;

    setIsAssigning(true);
    try {
      const { error } = await supabase
        .from('doing_projects')
        .update({ 
          assigned_doer: null,
          updated_at: new Date().toISOString()
        })
        .eq('id', assignProjectModal.id);

      if (error) throw error;

      toast({ title: 'Team member unassigned successfully!' });
      setAssignProjectModal(null);
      setSelectedMember('');
      fetchAssignedProjects();
    } catch (error) {
      console.error('Error unassigning member:', error);
      toast({ title: 'Error unassigning member', variant: 'destructive' });
    } finally {
      setIsAssigning(false);
    }
  };

  // Get team members for a specific team
  const getTeamMembersForProject = (project: AssignedProject) => {
    if (!project.assigned_team_id) return teamMembers;
    return teamMembers.filter(m => m.team_id === project.assigned_team_id);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
    );
  }

  const groupedProjects = {
    active: projects.filter(p => p.status === 'active'),
    completed: projects.filter(p => p.status === 'completed'),
    other: projects.filter(p => p.status !== 'active' && p.status !== 'completed'),
  };

  const stats = {
    total: projects.length,
    active: groupedProjects.active.length,
    completed: groupedProjects.completed.length,
  };

  return (
    <>
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <FolderOpen className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stats.total}</p>
                <p className="text-xs text-muted-foreground">Total Projects</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <ClipboardList className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stats.active}</p>
                <p className="text-xs text-muted-foreground">Active</p>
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

      {projects.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <FolderOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No projects assigned yet</h3>
            <p className="text-muted-foreground">
              Projects assigned to you by team leaders will appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {/* Active Projects */}
          {groupedProjects.active.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-primary" />
                Active Projects ({groupedProjects.active.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {groupedProjects.active.map(project => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    onClick={() => setSelectedProject(project)}
                    onAssign={isTeamLeader && ledTeamIds.includes(project.assigned_team_id) ? () => setAssignProjectModal(project) : undefined}
                    isTeamLeader={isTeamLeader && ledTeamIds.includes(project.assigned_team_id)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Completed Projects */}
          {groupedProjects.completed.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-accent-foreground" />
                Completed Projects ({groupedProjects.completed.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {groupedProjects.completed.map(project => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    onClick={() => setSelectedProject(project)}
                    onAssign={undefined}
                    isTeamLeader={false}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Project Detail Dialog */}
      <Dialog open={!!selectedProject} onOpenChange={() => setSelectedProject(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedProject?.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Status */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Status:</span>
              <Badge className={statusConfig[selectedProject?.status as keyof typeof statusConfig]?.color || 'bg-muted'}>
                {statusConfig[selectedProject?.status as keyof typeof statusConfig]?.label || selectedProject?.status}
              </Badge>
            </div>

            {/* Founder */}
            <div className="flex items-center gap-2 text-sm">
              <User className="w-4 h-4 text-muted-foreground" />
              <span className="text-muted-foreground">Requested by:</span>
              <span>{selectedProject?.founder?.full_name || selectedProject?.founder?.email}</span>
            </div>

            {/* Team */}
            <div className="flex items-center gap-2 text-sm">
              <FolderOpen className="w-4 h-4 text-muted-foreground" />
              <span className="text-muted-foreground">Team:</span>
              <span>{selectedProject?.team?.name}</span>
            </div>

            {/* Assigned Member */}
            {selectedProject?.assignedMember && (
              <div className="flex items-center gap-2 text-sm">
                <UserPlus className="w-4 h-4 text-muted-foreground" />
                <span className="text-muted-foreground">Assigned to:</span>
                <span>{selectedProject.assignedMember.full_name || selectedProject.assignedMember.email}</span>
              </div>
            )}

            {/* Brief Answers */}
            <div className="space-y-3 p-4 bg-muted/50 rounded-lg">
              <h4 className="font-medium flex items-center gap-2">
                <Eye className="w-4 h-4" />
                Brief Details
              </h4>
              {Object.entries(selectedProject?.brief_answers || {}).map(([key, value]) => {
                const question = selectedProject?.team?.briefing_questions?.find(q => q.id === key);
                return (
                  <div key={key} className="text-sm">
                    <p className="text-muted-foreground text-xs">{question?.question || key}</p>
                    <p className="mt-0.5">{value || '-'}</p>
                  </div>
                );
              })}
            </div>

            {/* Output Link for Completed Projects */}
            {selectedProject?.status === 'completed' && selectedProject?.output_link && (
              <div className="p-4 bg-accent/10 rounded-lg border border-accent/20">
                <h4 className="font-medium flex items-center gap-2 text-sm mb-2">
                  <ExternalLink className="w-4 h-4 text-accent-foreground" />
                  Final Output
                </h4>
                <a
                  href={selectedProject.output_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline text-sm break-all"
                >
                  {selectedProject.output_link}
                </a>
              </div>
            )}

            {/* Actions for Active Projects */}
            {selectedProject?.status === 'active' && (
              <div className="space-y-3 pt-4 border-t">
                {isTeamLeader && selectedProject?.assigned_team_id && ledTeamIds.includes(selectedProject.assigned_team_id) && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      setSelectedProject(null);
                      setAssignProjectModal(selectedProject);
                    }}
                  >
                    <UserPlus className="w-4 h-4 mr-2" />
                    {selectedProject.assigned_doer ? 'Reassign Member' : 'Assign Member'}
                  </Button>
                )}
                <Label>Output Link (optional)</Label>
                <Input
                  placeholder="https://..."
                  value={outputLink}
                  onChange={(e) => setOutputLink(e.target.value)}
                />
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    className="flex-1"
                    onClick={handleCancelProject}
                    disabled={isCancelling}
                  >
                    <XCircle className="w-4 h-4 mr-2" />
                    Cancel Project
                  </Button>
                  <Button
                    variant="accent"
                    className="flex-1"
                    onClick={handleMarkComplete}
                    disabled={isSubmitting}
                  >
                    Mark as Complete
                  </Button>
                </div>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              Created {selectedProject?.created_at ? formatDistanceToNow(new Date(selectedProject.created_at), { addSuffix: true }) : 'N/A'}
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assignment Modal */}
      <Dialog open={!!assignProjectModal} onOpenChange={() => { setAssignProjectModal(null); setSelectedMember(''); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {assignProjectModal?.assigned_doer ? 'Reassign Team Member' : 'Assign Team Member'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <p className="text-sm text-muted-foreground mb-2">
                {assignProjectModal?.assigned_doer ? 'Reassign' : 'Assign'} a team member to: <strong>{assignProjectModal?.title}</strong>
              </p>
              {assignProjectModal?.assignedMember && (
                <p className="text-sm text-muted-foreground">
                  Currently assigned to: <strong>{assignProjectModal.assignedMember.full_name || assignProjectModal.assignedMember.email}</strong>
                </p>
              )}
            </div>

            <Select value={selectedMember} onValueChange={setSelectedMember}>
              <SelectTrigger>
                <SelectValue placeholder="Select a team member" />
              </SelectTrigger>
              <SelectContent>
                {assignProjectModal && getTeamMembersForProject(assignProjectModal).map((member) => (
                  <SelectItem key={member.user_id} value={member.user_id}>
                    {member.user?.full_name || member.user?.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {assignProjectModal && getTeamMembersForProject(assignProjectModal).length === 0 && (
              <p className="text-sm text-muted-foreground">
                No team members found. Add members to the team first.
              </p>
            )}

            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => { setAssignProjectModal(null); setSelectedMember(''); }}
                >
                  Cancel
                </Button>
                <Button
                  variant="accent"
                  className="flex-1"
                  onClick={handleAssignMember}
                  disabled={!selectedMember || isAssigning}
                >
                  {assignProjectModal?.assigned_doer ? 'Reassign' : 'Assign'} Member
                </Button>
              </div>
              {assignProjectModal?.assigned_doer && (
                <Button
                  variant="destructive"
                  className="w-full"
                  onClick={handleUnassignMember}
                  disabled={isAssigning}
                >
                  <UserMinus className="w-4 h-4 mr-2" />
                  Unassign Member
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface ProjectCardProps {
  project: AssignedProject;
  onClick: () => void;
  onAssign?: () => void;
  isTeamLeader?: boolean;
}

function ProjectCard({ project, onClick, onAssign, isTeamLeader }: ProjectCardProps) {
  const config = statusConfig[project.status as keyof typeof statusConfig] || statusConfig.active;
  const StatusIcon = config.icon;

  return (
    <Card
      className="cursor-pointer transition-all hover:shadow-lg hover:border-primary/30"
      onClick={onClick}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <h3 className="font-semibold text-foreground line-clamp-1">
            {project.title}
          </h3>
          <Badge className={`shrink-0 text-xs ${config.color}`}>
            <StatusIcon className="w-3 h-3 mr-1" />
            {config.label}
          </Badge>
        </div>

        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
          <User className="w-4 h-4" />
          <span className="truncate">
            {project.founder?.full_name || project.founder?.email || 'Unknown'}
          </span>
        </div>

        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <FolderOpen className="w-4 h-4" />
          <span className="truncate">{project.team?.name}</span>
        </div>

        {/* Show assigned member */}
        {project.assignedMember && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground mt-2">
            <UserPlus className="w-4 h-4" />
            <span className="truncate">
              {project.assignedMember.full_name || project.assignedMember.email}
            </span>
          </div>
        )}

        {/* Show output link for completed projects */}
        {project.status === 'completed' && project.output_link && (
          <div className="flex items-center gap-2 text-sm mt-2">
            <ExternalLink className="w-4 h-4 text-accent-foreground" />
            <a
              href={project.output_link}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline truncate"
              onClick={(e) => e.stopPropagation()}
            >
              View Output
            </a>
          </div>
        )}

        <div className="flex items-center justify-between mt-3">
          <p className="text-xs text-muted-foreground">
            Updated {formatDistanceToNow(new Date(project.updated_at), { addSuffix: true })}
          </p>
          {isTeamLeader && onAssign && project.status === 'active' && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={(e) => {
                e.stopPropagation();
                onAssign();
              }}
            >
              <UserPlus className="w-3 h-3 mr-1" />
              {project.assigned_doer ? 'Reassign' : 'Assign'}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
