import { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { UserCog, Users, BookOpen, Shield, Trash2, FileText, UsersRound, Pencil, Save, X, RefreshCw, Crown, Building2, LayoutDashboard } from 'lucide-react';
import { InviteUserModal } from '@/components/admin/InviteUserModal';
import { CreateUserModal } from '@/components/admin/CreateUserModal';
import { BriefSchemaEditor } from '@/components/admin/BriefSchemaEditor';
import { ResetPasswordModal } from '@/components/admin/ResetPasswordModal';
import { TeamManagement } from '@/components/admin/TeamManagement';
import { CategoryManager } from '@/components/admin/CategoryManager';
import { KanbanBoard } from '@/components/kanban/KanbanBoard';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
import type { Database } from '@/integrations/supabase/types';

type AppRole = Database['public']['Enums']['app_role'];
type PlaybookStatus = Database['public']['Enums']['playbook_status'];

interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: AppRole;
  created_at: string | null;
  assigned_doer: string | null;
  founder_category: string | null;
}

interface FounderCategory {
  id: string;
  code: string;
  industry: string;
  stage: string;
}

interface UserPlaybook {
  id: string;
  status: PlaybookStatus;
  user_id: string;
  playbook_id: string;
  assigned_doer: string | null;
  created_at: string | null;
  user: { full_name: string | null; email: string } | null;
  playbook: { title: string } | null;
  doer: { full_name: string | null; email: string } | null;
}

interface DoingTeam {
  id: string;
  name: string;
  description: string | null;
  typeform_url: string | null;
  display_order: number;
  is_active: boolean;
}

const roleColors: Record<AppRole, string> = {
  founder: 'bg-primary/10 text-primary',
  doer: 'bg-accent/20 text-accent-foreground',
  doing_team: 'bg-blue-100 text-blue-800',
  admin: 'bg-red-100 text-red-800',
};

const statusColors: Record<PlaybookStatus, string> = {
  to_be_briefed: 'bg-muted text-muted-foreground',
  awaiting_brief: 'bg-yellow-100 text-yellow-800',
  briefed_underway: 'bg-primary/10 text-primary',
  completed: 'bg-accent/20 text-accent-foreground',
};

export default function Admin() {
  const { user, profile, loading: authLoading } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [userPlaybooks, setUserPlaybooks] = useState<UserPlaybook[]>([]);
  const [doingTeams, setDoingTeams] = useState<DoingTeam[]>([]);
  const [doers, setDoers] = useState<Profile[]>([]);
  const [founderCategories, setFounderCategories] = useState<FounderCategory[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingRole, setUpdatingRole] = useState<string | null>(null);
  const [updatingDoer, setUpdatingDoer] = useState<string | null>(null);
  const [updatingFounderDoer, setUpdatingFounderDoer] = useState<string | null>(null);
  const [updatingCategory, setUpdatingCategory] = useState<string | null>(null);
  const [deletingUser, setDeletingUser] = useState<string | null>(null);
  const [editingTeam, setEditingTeam] = useState<string | null>(null);
  const [editedTypeformUrl, setEditedTypeformUrl] = useState('');
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (profile?.role === 'admin') {
      fetchData();
    }
  }, [profile]);

  const fetchData = async () => {
    try {
      // Fetch all profiles including assigned_doer and founder_category
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, email, full_name, role, created_at, assigned_doer, founder_category')
        .order('created_at', { ascending: false });

      // Fetch founder categories
      const { data: categoriesData } = await supabase
        .from('founder_categories')
        .select('id, code, industry, stage')
        .order('code');

      // Fetch all user playbooks with relations
      const { data: playbooksData } = await supabase
        .from('user_playbooks')
        .select(`
          id,
          status,
          user_id,
          playbook_id,
          assigned_doer,
          created_at,
          user:profiles!user_playbooks_user_id_fkey(full_name, email),
          playbook:master_playbooks(title),
          doer:profiles!user_playbooks_assigned_doer_fkey(full_name, email)
        `)
        .order('created_at', { ascending: false });

      // Fetch doing teams
      const { data: teamsData } = await supabase
        .from('doing_teams')
        .select('id, name, description, typeform_url, display_order, is_active')
        .order('display_order');

      if (categoriesData) {
        setFounderCategories(categoriesData);
      }

      if (profilesData) {
        setProfiles(profilesData as Profile[]);
        // Filter doers for assignment dropdown
        setDoers(profilesData.filter(p => p.role === 'doer' || p.role === 'doing_team') as Profile[]);
      }

      if (playbooksData) {
        setUserPlaybooks(playbooksData as unknown as UserPlaybook[]);
      }

      if (teamsData) {
        setDoingTeams(teamsData as DoingTeam[]);
      }
    } catch (error) {
      console.error('Error fetching admin data:', error);
      toast.error('Failed to load admin data');
    } finally {
      setLoading(false);
    }
  };

  const startEditingTeam = (team: DoingTeam) => {
    setEditingTeam(team.id);
    setEditedTypeformUrl(team.typeform_url || '');
  };

  const cancelEditingTeam = () => {
    setEditingTeam(null);
    setEditedTypeformUrl('');
  };

  const saveTeamTypeformUrl = async (teamId: string) => {
    try {
      const { error } = await supabase
        .from('doing_teams')
        .update({ typeform_url: editedTypeformUrl || null })
        .eq('id', teamId);

      if (error) throw error;

      toast.success('Typeform URL updated successfully');
      setDoingTeams(prev => prev.map(t => 
        t.id === teamId ? { ...t, typeform_url: editedTypeformUrl || null } : t
      ));
      setEditingTeam(null);
      setEditedTypeformUrl('');
    } catch (error) {
      console.error('Error updating typeform URL:', error);
      toast.error('Failed to update Typeform URL');
    }
  };

  const toggleTeamActive = async (teamId: string, isActive: boolean) => {
    try {
      const { error } = await supabase
        .from('doing_teams')
        .update({ is_active: !isActive })
        .eq('id', teamId);

      if (error) throw error;

      toast.success(isActive ? 'Team deactivated' : 'Team activated');
      setDoingTeams(prev => prev.map(t => 
        t.id === teamId ? { ...t, is_active: !isActive } : t
      ));
    } catch (error) {
      console.error('Error toggling team status:', error);
      toast.error('Failed to update team status');
    }
  };

  const updateUserRole = async (userId: string, newRole: AppRole) => {
    setUpdatingRole(userId);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ role: newRole })
        .eq('id', userId);

      if (error) throw error;

      toast.success('User role updated successfully');
      setProfiles(prev => prev.map(p => 
        p.id === userId ? { ...p, role: newRole } : p
      ));
    } catch (error) {
      console.error('Error updating role:', error);
      toast.error('Failed to update user role');
    } finally {
      setUpdatingRole(null);
    }
  };

  const assignDoerToFounder = async (founderId: string, doerId: string | null) => {
    setUpdatingFounderDoer(founderId);
    try {
      // Update the founder's profile with the assigned doer
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ assigned_doer: doerId })
        .eq('id', founderId);

      if (profileError) throw profileError;

      // Also update all the founder's existing playbooks with the new doer
      const { error: playbooksError } = await supabase
        .from('user_playbooks')
        .update({ assigned_doer: doerId })
        .eq('user_id', founderId);

      if (playbooksError) {
        console.error('Error updating playbooks:', playbooksError);
      }

      // Update all doing_projects linked to this founder's playbooks
      const { error: projectsError } = await supabase
        .from('doing_projects')
        .update({ assigned_doer: doerId })
        .eq('founder_id', founderId);

      if (projectsError) {
        console.error('Error updating doing_projects:', projectsError);
      }

      toast.success(doerId ? 'Doer assigned to founder and all their playbooks/projects' : 'Doer unassigned from founder');
      setProfiles(prev => prev.map(p => 
        p.id === founderId ? { ...p, assigned_doer: doerId } : p
      ));
      
      // Refresh playbooks data to show updated assignments
      fetchData();
    } catch (error) {
      console.error('Error assigning doer to founder:', error);
      toast.error('Failed to assign doer');
    } finally {
      setUpdatingFounderDoer(null);
    }
  };

  const updateFounderCategory = async (founderId: string, categoryCode: string | null) => {
    setUpdatingCategory(founderId);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ founder_category: categoryCode })
        .eq('id', founderId);

      if (error) throw error;

      toast.success(categoryCode ? 'Category updated successfully' : 'Category removed');
      setProfiles(prev => prev.map(p => 
        p.id === founderId ? { ...p, founder_category: categoryCode } : p
      ));
    } catch (error) {
      console.error('Error updating founder category:', error);
      toast.error('Failed to update category');
    } finally {
      setUpdatingCategory(null);
    }
  };

  const assignDoerToPlaybook = async (playbookId: string, doerId: string | null) => {
    setUpdatingDoer(playbookId);
    try {
      const { error } = await supabase
        .from('user_playbooks')
        .update({ assigned_doer: doerId })
        .eq('id', playbookId);

      if (error) throw error;

      toast.success(doerId ? 'Doer assigned successfully' : 'Doer unassigned');
      fetchData(); // Refresh to get updated doer info
    } catch (error) {
      console.error('Error assigning doer:', error);
      toast.error('Failed to assign doer');
    } finally {
      setUpdatingDoer(null);
    }
  };

  const deleteUser = async (userId: string) => {
    setDeletingUser(userId);
    try {
      const response = await supabase.functions.invoke('delete-user', {
        body: { userId },
      });

      if (response.error) {
        throw new Error(response.error.message || 'Failed to delete user');
      }

      if (response.data?.error) {
        throw new Error(response.data.error);
      }

      toast.success('User deleted successfully');
      setProfiles(prev => prev.filter(p => p.id !== userId));
    } catch (error: any) {
      console.error('Error deleting user:', error);
      toast.error(error.message || 'Failed to delete user');
    } finally {
      setDeletingUser(null);
    }
  };

  const syncAllAssignments = async () => {
    setSyncing(true);
    try {
      // Get all founders with assigned doers
      const foundersWithDoers = profiles.filter(p => p.role === 'founder' && p.assigned_doer);
      
      let updatedPlaybooks = 0;
      let updatedProjects = 0;

      for (const founder of foundersWithDoers) {
        // Update all playbooks for this founder
        const { data: playbooksData, error: playbooksError } = await supabase
          .from('user_playbooks')
          .update({ assigned_doer: founder.assigned_doer })
          .eq('user_id', founder.id)
          .neq('assigned_doer', founder.assigned_doer)
          .select('id');

        if (!playbooksError && playbooksData) {
          updatedPlaybooks += playbooksData.length;
        }

        // Update all doing_projects for this founder
        const { data: projectsData, error: projectsError } = await supabase
          .from('doing_projects')
          .update({ assigned_doer: founder.assigned_doer })
          .eq('founder_id', founder.id)
          .neq('assigned_doer', founder.assigned_doer)
          .select('id');

        if (!projectsError && projectsData) {
          updatedProjects += projectsData.length;
        }
      }

      // Also sync playbooks with null assigned_doer where founder has one
      for (const founder of foundersWithDoers) {
        const { data: nullPlaybooks } = await supabase
          .from('user_playbooks')
          .update({ assigned_doer: founder.assigned_doer })
          .eq('user_id', founder.id)
          .is('assigned_doer', null)
          .select('id');

        if (nullPlaybooks) {
          updatedPlaybooks += nullPlaybooks.length;
        }

        const { data: nullProjects } = await supabase
          .from('doing_projects')
          .update({ assigned_doer: founder.assigned_doer })
          .eq('founder_id', founder.id)
          .is('assigned_doer', null)
          .select('id');

        if (nullProjects) {
          updatedProjects += nullProjects.length;
        }
      }

      if (updatedPlaybooks === 0 && updatedProjects === 0) {
        toast.success('All assignments are already in sync!');
      } else {
        toast.success(`Synced ${updatedPlaybooks} playbooks and ${updatedProjects} projects`);
      }
      
      fetchData();
    } catch (error) {
      console.error('Error syncing assignments:', error);
      toast.error('Failed to sync assignments');
    } finally {
      setSyncing(false);
    }
  };

  if (authLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (profile?.role !== 'admin') {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <Card className="max-w-md">
          <CardContent className="p-6 text-center">
            <Shield className="w-12 h-12 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-bold text-foreground mb-2">Access Denied</h2>
            <p className="text-muted-foreground">
              You don't have permission to access the admin panel.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const filteredProfiles = profiles.filter(p =>
    p.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.full_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredPlaybooks = userPlaybooks.filter(up =>
    up.user?.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    up.user?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    up.playbook?.title?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const stats = {
    totalUsers: profiles.length,
    founders: profiles.filter(p => p.role === 'founder').length,
    doers: profiles.filter(p => p.role === 'doer').length,
    pendingBriefs: userPlaybooks.filter(up => up.status === 'to_be_briefed' || up.status === 'awaiting_brief').length,
  };

  const getDoerName = (doerId: string | null) => {
    if (!doerId) return null;
    const doer = profiles.find(p => p.id === doerId);
    return doer ? (doer.full_name || doer.email) : null;
  };

  return (
    <div className="p-4 lg:p-6">
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-primary" />
            Admin Panel
          </span>
        }
        subtitle="Manage users, roles, and playbook assignments"
        search={{
          value: searchQuery,
          onChange: setSearchQuery,
          placeholder: "Search users or playbooks...",
        }}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={syncAllAssignments}
              disabled={syncing}
              className="flex items-center gap-2"
            >
              <RefreshCw className={cn("w-4 h-4", syncing && "animate-spin")} />
              {syncing ? 'Syncing...' : 'Sync Assignments'}
            </Button>
            <CreateUserModal onUserCreated={fetchData} />
            <InviteUserModal onUserInvited={fetchData} />
          </>
        }
        className="mb-6"
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stats.totalUsers}</p>
                <p className="text-xs text-muted-foreground">Total Users</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-accent/20">
                <UserCog className="w-5 h-5 text-accent-foreground" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stats.founders}</p>
                <p className="text-xs text-muted-foreground">Founders</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-100">
                <Users className="w-5 h-5 text-blue-800" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stats.doers}</p>
                <p className="text-xs text-muted-foreground">Doers</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-yellow-100">
                <BookOpen className="w-5 h-5 text-yellow-800" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stats.pendingBriefs}</p>
                <p className="text-xs text-muted-foreground">Pending Briefs</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="users" className="space-y-4">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="users" className="flex items-center gap-2">
            <Users className="w-4 h-4" />
            <span className="hidden sm:inline">Users</span> ({profiles.length})
          </TabsTrigger>
          <TabsTrigger value="categories" className="flex items-center gap-2">
            <Building2 className="w-4 h-4" />
            <span className="hidden sm:inline">Categories</span>
          </TabsTrigger>
          <TabsTrigger value="playbooks" className="flex items-center gap-2">
            <LayoutDashboard className="w-4 h-4" />
            <span className="hidden sm:inline">Doing Playbooks</span>
          </TabsTrigger>
          <TabsTrigger value="assignments" className="flex items-center gap-2">
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">Assignments</span>
          </TabsTrigger>
          <TabsTrigger value="schemas" className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            <span className="hidden sm:inline">Schemas</span>
          </TabsTrigger>
          <TabsTrigger value="doing-teams" className="flex items-center gap-2">
            <UsersRound className="w-4 h-4" />
            <span className="hidden sm:inline">Teams</span>
          </TabsTrigger>
          <TabsTrigger value="team-management" className="flex items-center gap-2">
            <Crown className="w-4 h-4" />
            <span className="hidden sm:inline">Leaders</span>
          </TabsTrigger>
        </TabsList>

        {/* Categories Tab */}
        <TabsContent value="categories">
          <CategoryManager />
        </TabsContent>

        {/* Doing Playbooks Tab - Dashboard View */}
        <TabsContent value="playbooks" className="-mx-4 lg:-mx-6">
          <KanbanBoard selectedStep={null} />
        </TabsContent>

        {/* Users Tab */}
        <TabsContent value="users">
          <Card>
            <CardHeader>
              <CardTitle>User Management</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>User</TableHead>
                        <TableHead className="hidden md:table-cell">Email</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead className="hidden lg:table-cell">Assigned Doer</TableHead>
                        <TableHead className="hidden lg:table-cell">Joined</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredProfiles.map(p => (
                        <TableRow key={p.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                                <span className="text-sm font-medium text-primary">
                                  {p.full_name?.charAt(0) || p.email.charAt(0).toUpperCase()}
                                </span>
                              </div>
                              <span className="font-medium">{p.full_name || 'No name'}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground hidden md:table-cell">{p.email}</TableCell>
                          <TableCell>
                            <Badge className={cn('capitalize', roleColors[p.role])}>
                              {p.role.replace('_', ' ')}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {p.role === 'founder' ? (
                              <Select
                                value={p.founder_category || 'none'}
                                onValueChange={(value) => updateFounderCategory(p.id, value === 'none' ? null : value)}
                                disabled={updatingCategory === p.id}
                              >
                                <SelectTrigger className="w-32">
                                  <SelectValue placeholder="Set category" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">No category</SelectItem>
                                  {founderCategories.map(cat => (
                                    <SelectItem key={cat.id} value={cat.code}>
                                      {cat.code} - {cat.industry} ({cat.stage})
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <span className="text-muted-foreground text-sm">-</span>
                            )}
                          </TableCell>
                          <TableCell className="hidden lg:table-cell">
                            {p.role === 'founder' ? (
                              <Select
                                value={p.assigned_doer || 'unassigned'}
                                onValueChange={(value) => assignDoerToFounder(p.id, value === 'unassigned' ? null : value)}
                                disabled={updatingFounderDoer === p.id}
                              >
                                <SelectTrigger className="w-36">
                                  <SelectValue placeholder="Assign doer" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="unassigned">Unassigned</SelectItem>
                                  {doers.map(doer => (
                                    <SelectItem key={doer.id} value={doer.id}>
                                      {doer.full_name || doer.email}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <span className="text-muted-foreground text-sm">-</span>
                            )}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm hidden lg:table-cell">
                            {p.created_at ? new Date(p.created_at).toLocaleDateString() : '-'}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Select
                                value={p.role}
                                onValueChange={(value) => updateUserRole(p.id, value as AppRole)}
                                disabled={updatingRole === p.id || p.id === user.id}
                              >
                                <SelectTrigger className="w-28">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="founder">Founder</SelectItem>
                                  <SelectItem value="doer">Doer</SelectItem>
                                  <SelectItem value="doing_team">Doing Team</SelectItem>
                                  <SelectItem value="admin">Admin</SelectItem>
                                </SelectContent>
                              </Select>

                              <ResetPasswordModal
                                userId={p.id}
                                userName={p.full_name || ''}
                                userEmail={p.email}
                                disabled={p.id === user.id}
                              />
                              
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button 
                                    variant="ghost" 
                                    size="icon"
                                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                    disabled={p.id === user.id || deletingUser === p.id}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Delete User</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Are you sure you want to delete <strong>{p.full_name || p.email}</strong>? 
                                      This action cannot be undone and will permanently remove the user and all their data.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => deleteUser(p.id)}
                                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    >
                                      Delete
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Assignments Tab */}
        <TabsContent value="assignments">
          <Card>
            <CardHeader>
              <CardTitle>Playbook Assignments</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Founder</TableHead>
                        <TableHead>Playbook</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Assigned Doer</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPlaybooks.map(up => (
                        <TableRow key={up.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                                <span className="text-sm font-medium text-primary">
                                  {up.user?.full_name?.charAt(0) || up.user?.email?.charAt(0)?.toUpperCase() || '?'}
                                </span>
                              </div>
                              <div>
                                <p className="font-medium">{up.user?.full_name || 'No name'}</p>
                                <p className="text-xs text-muted-foreground">{up.user?.email}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="font-medium">{up.playbook?.title}</TableCell>
                          <TableCell>
                            <Badge className={cn('capitalize', statusColors[up.status])}>
                              {up.status.replace(/_/g, ' ')}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {up.doer ? (
                              <span className="text-sm">{up.doer.full_name || up.doer.email}</span>
                            ) : (
                              <span className="text-sm text-muted-foreground">Unassigned</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Select
                              value={up.assigned_doer || 'unassigned'}
                              onValueChange={(value) => assignDoerToPlaybook(up.id, value === 'unassigned' ? null : value)}
                              disabled={updatingDoer === up.id}
                            >
                              <SelectTrigger className="w-40">
                                <SelectValue placeholder="Assign doer" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="unassigned">Unassigned</SelectItem>
                                {doers.map(doer => (
                                  <SelectItem key={doer.id} value={doer.id}>
                                    {doer.full_name || doer.email}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Brief Schemas Tab */}
        <TabsContent value="schemas">
          <Card>
            <CardHeader>
              <CardTitle>Brief Schema Management</CardTitle>
            </CardHeader>
            <CardContent>
              <BriefSchemaEditor />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Doing Teams Tab */}
        <TabsContent value="doing-teams">
          <Card>
            <CardHeader>
              <CardTitle>Doing Teams Management</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Order</TableHead>
                        <TableHead>Team Name</TableHead>
                        <TableHead>Typeform URL</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {doingTeams.map(team => (
                        <TableRow key={team.id} className={!team.is_active ? 'opacity-50' : ''}>
                          <TableCell className="text-muted-foreground">{team.display_order}</TableCell>
                          <TableCell>
                            <div>
                              <p className="font-medium">{team.name}</p>
                              {team.description && (
                                <p className="text-xs text-muted-foreground truncate max-w-xs">{team.description}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            {editingTeam === team.id ? (
                              <div className="flex items-center gap-2">
                                <Input
                                  value={editedTypeformUrl}
                                  onChange={(e) => setEditedTypeformUrl(e.target.value)}
                                  placeholder="https://typeform.com/to/..."
                                  className="w-64"
                                />
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => saveTeamTypeformUrl(team.id)}
                                  className="text-primary hover:text-primary"
                                >
                                  <Save className="w-4 h-4" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={cancelEditingTeam}
                                  className="text-muted-foreground"
                                >
                                  <X className="w-4 h-4" />
                                </Button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span className="text-sm text-muted-foreground truncate max-w-xs">
                                  {team.typeform_url || 'Not set'}
                                </span>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => startEditingTeam(team)}
                                >
                                  <Pencil className="w-4 h-4" />
                                </Button>
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge className={team.is_active ? 'bg-accent/20 text-accent-foreground' : 'bg-muted text-muted-foreground'}>
                              {team.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => toggleTeamActive(team.id, team.is_active)}
                            >
                              {team.is_active ? 'Deactivate' : 'Activate'}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Team Management Tab */}
        <TabsContent value="team-management">
          <Card>
            <CardHeader>
              <CardTitle>Team Leaders & Members</CardTitle>
            </CardHeader>
            <CardContent>
              <TeamManagement />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
