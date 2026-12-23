import { useState, useEffect } from 'react';
import { Plus, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { UserPlaybook, PlaybookStatus } from '@/types/database';
import { PlaybookCard } from './PlaybookCard';
import { AddPlaybookModal } from './AddPlaybookModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

interface KanbanBoardProps {
  selectedStep: string | null;
}

interface Column {
  id: string;
  title: string;
  statuses: PlaybookStatus[];
  dotColor: string;
}

const founderColumns: Column[] = [
  { id: 'todo', title: 'TO BE BRIEFED', statuses: ['to_be_briefed'], dotColor: 'bg-amber-500' },
  { id: 'progress', title: 'BRIEFED / UNDERWAY', statuses: ['briefed_underway'], dotColor: 'bg-primary' },
  { id: 'done', title: 'COMPLETED', statuses: ['completed'], dotColor: 'bg-accent' },
];

const doerColumns: Column[] = [
  { id: 'awaiting', title: 'AWAITING BRIEF', statuses: ['to_be_briefed', 'awaiting_brief'], dotColor: 'bg-amber-500' },
  { id: 'progress', title: 'BRIEFED / UNDERWAY', statuses: ['briefed_underway'], dotColor: 'bg-primary' },
  { id: 'done', title: 'COMPLETED', statuses: ['completed'], dotColor: 'bg-accent' },
];

export function KanbanBoard({ selectedStep }: KanbanBoardProps) {
  const { profile, user } = useAuth();
  const [playbooks, setPlaybooks] = useState<UserPlaybook[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);

  const columns = profile?.role === 'doer' ? doerColumns : founderColumns;

  const fetchPlaybooks = async () => {
    if (!user) return;
    
    setLoading(true);
    try {
      let query = supabase
        .from('user_playbooks')
        .select(`
          *,
          playbook:master_playbooks(*, suggested_build_order)
        `)
        .order('created_at', { ascending: false });

      if (profile?.role === 'founder') {
        query = query.eq('user_id', user.id);
      } else if (profile?.role === 'doer') {
        query = query.eq('assigned_doer', user.id);
      }

      const { data, error } = await query;
      
      if (error) throw error;
      setPlaybooks((data || []) as UserPlaybook[]);
    } catch (error) {
      console.error('Error fetching playbooks:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlaybooks();
  }, [user, profile]);

  const filteredPlaybooks = playbooks.filter(p => {
    const matchesSearch = !searchQuery || 
      p.playbook?.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.playbook?.description?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStep = !selectedStep || p.playbook?.default_blueprint_step === selectedStep;
    
    return matchesSearch && matchesStep;
  });

  const getColumnPlaybooks = (column: Column) => {
    const columnPlaybooks = filteredPlaybooks.filter(p => column.statuses.includes(p.status));
    // Sort "To Be Briefed" column by suggested_build_order
    if (column.id === 'todo' || column.id === 'awaiting') {
      return columnPlaybooks.sort((a, b) => {
        const orderA = (a.playbook as any)?.suggested_build_order ?? 999;
        const orderB = (b.playbook as any)?.suggested_build_order ?? 999;
        return orderA - orderB;
      });
    }
    return columnPlaybooks;
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6">
        {columns.map((column) => (
          <div key={column.id} className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 min-h-screen">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Doing Playbooks</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Here is a project management view for all of the Doing Playbooks included in your Founder Roadmap. To add additional Playbooks, click{' '}
            <button 
              onClick={() => setAddModalOpen(true)} 
              className="text-primary hover:underline font-medium"
            >
              + Add a Playbook
            </button>
          </p>
        </div>
        
        <div className="flex items-center gap-3 w-full sm:w-auto">
          {profile?.role === 'founder' && (
            <Button variant="outline" onClick={() => setAddModalOpen(true)} className="whitespace-nowrap">
              <Plus className="w-4 h-4 mr-2" />
              Add a Playbook
            </Button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search Playbooks"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Kanban Columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6">
        {columns.map((column) => {
          const columnPlaybooks = getColumnPlaybooks(column);
          
          return (
            <div key={column.id} className="min-h-[500px]">
              {/* Column Header */}
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-border">
                <div className="flex items-center gap-2">
                  <span className={cn('w-2.5 h-2.5 rounded-full', column.dotColor)} />
                  <h2 className="font-semibold text-sm text-foreground tracking-wide">
                    {column.title}
                  </h2>
                  <span className="text-sm text-muted-foreground">
                    {columnPlaybooks.length}
                  </span>
                </div>
                
                {profile?.role === 'founder' && (
                  <Button 
                    variant="ghost" 
                    size="icon"
                    className="h-6 w-6 text-muted-foreground hover:text-primary"
                    onClick={() => setAddModalOpen(true)}
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                )}
              </div>
              
              {/* Cards */}
              <div className="space-y-4">
                {columnPlaybooks.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground text-sm border border-dashed border-border rounded-lg">
                    No playbooks here yet
                  </div>
                ) : (
                  columnPlaybooks.map((playbook) => (
                    <PlaybookCard
                      key={playbook.id}
                      userPlaybook={playbook}
                      userRole={profile?.role || 'founder'}
                      onUpdate={fetchPlaybooks}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Playbook Modal */}
      {profile?.role === 'founder' && (
        <AddPlaybookModal
          open={addModalOpen}
          onOpenChange={setAddModalOpen}
          onSuccess={fetchPlaybooks}
          founderCategory={profile.founder_category}
        />
      )}
    </div>
  );
}
