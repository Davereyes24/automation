import { useState, useEffect } from 'react';
import { Users, UserPlus, Trash2, Crown, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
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
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';

interface DoingTeam {
  id: string;
  name: string;
  team_leader_id: string | null;
  is_active: boolean;
}

interface TeamMember {
  id: string;
  team_id: string;
  user_id: string;
  user: {
    id: string;
    full_name: string | null;
    email: string;
  };
}

interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
}

export function TeamManagement() {
  const [loading, setLoading] = useState(true);
  const [teams, setTeams] = useState<DoingTeam[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const [addMemberDialogOpen, setAddMemberDialogOpen] = useState(false);
  const [selectedMemberToAdd, setSelectedMemberToAdd] = useState<string>('');
  const [isAddingMember, setIsAddingMember] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [teamsRes, membersRes, profilesRes] = await Promise.all([
        supabase
          .from('doing_teams')
          .select('id, name, team_leader_id, is_active')
          .order('display_order'),
        supabase
          .from('team_members')
          .select('id, team_id, user_id, user:profiles(id, full_name, email)'),
        supabase
          .from('profiles')
          .select('id, email, full_name, role')
          .in('role', ['doer', 'doing_team']),
      ]);

      if (teamsRes.data) setTeams(teamsRes.data as DoingTeam[]);
      if (membersRes.data) setTeamMembers(membersRes.data as unknown as TeamMember[]);
      if (profilesRes.data) setProfiles(profilesRes.data as Profile[]);
    } catch (error) {
      console.error('Error fetching team data:', error);
      toast.error('Failed to load team data');
    } finally {
      setLoading(false);
    }
  };

  const getTeamLeader = (leaderId: string | null) => {
    if (!leaderId) return null;
    return profiles.find(p => p.id === leaderId);
  };

  const getTeamMembers = (teamId: string) => {
    return teamMembers.filter(m => m.team_id === teamId);
  };

  const getAvailableMembers = (teamId: string) => {
    const currentMemberIds = getTeamMembers(teamId).map(m => m.user_id);
    const team = teams.find(t => t.id === teamId);
    return profiles.filter(
      p => !currentMemberIds.includes(p.id) && p.id !== team?.team_leader_id
    );
  };

  const handleAssignLeader = async (teamId: string, leaderId: string | null) => {
    try {
      const { error } = await supabase
        .from('doing_teams')
        .update({ team_leader_id: leaderId })
        .eq('id', teamId);

      if (error) throw error;

      toast.success(leaderId ? 'Team leader assigned' : 'Team leader removed');
      setTeams(prev => prev.map(t => 
        t.id === teamId ? { ...t, team_leader_id: leaderId } : t
      ));
    } catch (error) {
      console.error('Error assigning leader:', error);
      toast.error('Failed to assign team leader');
    }
  };

  const handleAddMember = async () => {
    if (!selectedTeam || !selectedMemberToAdd) return;

    setIsAddingMember(true);
    try {
      const { error } = await supabase
        .from('team_members')
        .insert({
          team_id: selectedTeam,
          user_id: selectedMemberToAdd,
        });

      if (error) throw error;

      toast.success('Member added to team');
      setAddMemberDialogOpen(false);
      setSelectedMemberToAdd('');
      fetchData();
    } catch (error) {
      console.error('Error adding member:', error);
      toast.error('Failed to add member');
    } finally {
      setIsAddingMember(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    try {
      const { error } = await supabase
        .from('team_members')
        .delete()
        .eq('id', memberId);

      if (error) throw error;

      toast.success('Member removed from team');
      setTeamMembers(prev => prev.filter(m => m.id !== memberId));
    } catch (error) {
      console.error('Error removing member:', error);
      toast.error('Failed to remove member');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <Skeleton key={i} className="h-40" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {teams.filter(t => t.is_active).map(team => {
        const leader = getTeamLeader(team.team_leader_id);
        const members = getTeamMembers(team.id);

        return (
          <Card key={team.id}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="w-5 h-5 text-primary" />
                  {team.name}
                </CardTitle>
                <Badge variant="secondary">
                  {members.length} member{members.length !== 1 ? 's' : ''}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Team Leader */}
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 min-w-[120px]">
                  <Crown className="w-4 h-4 text-yellow-500" />
                  <span className="text-sm font-medium">Team Leader:</span>
                </div>
                <Select
                  value={team.team_leader_id || 'unassigned'}
                  onValueChange={(value) => handleAssignLeader(team.id, value === 'unassigned' ? null : value)}
                >
                  <SelectTrigger className="w-64">
                    <SelectValue placeholder="Assign leader" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">No leader assigned</SelectItem>
                    {profiles.map(p => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.full_name || p.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Team Members */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium">Team Members:</span>
                  <Dialog open={addMemberDialogOpen && selectedTeam === team.id} onOpenChange={(open) => {
                    setAddMemberDialogOpen(open);
                    if (open) setSelectedTeam(team.id);
                  }}>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm" onClick={() => setSelectedTeam(team.id)}>
                        <UserPlus className="w-4 h-4 mr-2" />
                        Add Member
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add Member to {team.name}</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <Select value={selectedMemberToAdd} onValueChange={setSelectedMemberToAdd}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a user" />
                          </SelectTrigger>
                          <SelectContent>
                            {getAvailableMembers(team.id).map(p => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.full_name || p.email}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        {getAvailableMembers(team.id).length === 0 && (
                          <p className="text-sm text-muted-foreground">
                            No available users to add. All doers/team members are already in this team.
                          </p>
                        )}

                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            className="flex-1"
                            onClick={() => setAddMemberDialogOpen(false)}
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="accent"
                            className="flex-1"
                            onClick={handleAddMember}
                            disabled={!selectedMemberToAdd || isAddingMember}
                          >
                            Add Member
                          </Button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                {members.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-2">
                    No members assigned to this team yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {members.map(member => (
                      <div
                        key={member.id}
                        className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-full"
                      >
                        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="text-xs font-medium text-primary">
                            {member.user?.full_name?.charAt(0) || member.user?.email?.charAt(0)?.toUpperCase()}
                          </span>
                        </div>
                        <span className="text-sm">
                          {member.user?.full_name || member.user?.email}
                        </span>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <button className="text-muted-foreground hover:text-destructive transition-colors">
                              <X className="w-4 h-4" />
                            </button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Remove Member</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to remove {member.user?.full_name || member.user?.email} from {team.name}?
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleRemoveMember(member.id)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                Remove
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
