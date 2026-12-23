import { useState, useEffect } from 'react';
import { Search, Plus, Check, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { MasterPlaybook, FounderCategory } from '@/types/database';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';

interface AddPlaybookModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  founderCategory: FounderCategory | null;
}

export function AddPlaybookModal({ open, onOpenChange, onSuccess, founderCategory }: AddPlaybookModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [masterPlaybooks, setMasterPlaybooks] = useState<MasterPlaybook[]>([]);
  const [existingPlaybookIds, setExistingPlaybookIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [addingIds, setAddingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (open) {
      fetchPlaybooks();
    }
  }, [open]);

  const fetchPlaybooks = async () => {
    if (!user) return;
    
    setLoading(true);
    try {
      // Fetch master playbooks
      const { data: masters } = await supabase
        .from('master_playbooks')
        .select('*')
        .order('title');

      // Fetch user's existing playbooks
      const { data: userPlaybooks } = await supabase
        .from('user_playbooks')
        .select('playbook_id')
        .eq('user_id', user.id);

      if (masters) setMasterPlaybooks(masters as MasterPlaybook[]);
      if (userPlaybooks) {
        setExistingPlaybookIds(new Set(userPlaybooks.map(p => p.playbook_id)));
      }
    } catch (error) {
      console.error('Error fetching playbooks:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddPlaybook = async (playbookId: string) => {
    if (!user) return;

    setAddingIds(prev => new Set(prev).add(playbookId));
    
    try {
      // Get the founder's assigned doer from their profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('assigned_doer')
        .eq('id', user.id)
        .single();

      const { error } = await supabase
        .from('user_playbooks')
        .insert({
          user_id: user.id,
          playbook_id: playbookId,
          status: 'to_be_briefed',
          assigned_doer: profile?.assigned_doer || null,
        });

      if (error) throw error;

      setExistingPlaybookIds(prev => new Set(prev).add(playbookId));
      toast({ title: 'Playbook added to your dashboard!' });
      onSuccess();
    } catch (error) {
      toast({ title: 'Error adding playbook', variant: 'destructive' });
    } finally {
      setAddingIds(prev => {
        const next = new Set(prev);
        next.delete(playbookId);
        return next;
      });
    }
  };

  const filteredPlaybooks = masterPlaybooks.filter(p =>
    p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const recommendedPlaybooks = filteredPlaybooks.filter(p => 
    founderCategory && p.is_recommended_for?.includes(founderCategory)
  );

  const otherPlaybooks = filteredPlaybooks.filter(p =>
    !founderCategory || !p.is_recommended_for?.includes(founderCategory)
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
        <DialogHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <DialogTitle className="text-xl font-bold">
            Choose a Playbook to add to your Dashboard
          </DialogTitle>
          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search Playbooks"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-10 rounded-full bg-muted/50 border-transparent shadow-sm focus-visible:ring-2 focus-visible:ring-primary/20"
            />
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              {/* Recommended Playbooks */}
              {recommendedPlaybooks.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-accent" />
                    Recommended for you
                  </h3>
                  <div className="space-y-2">
                    {recommendedPlaybooks.map((playbook) => (
                      <PlaybookListItem
                        key={playbook.id}
                        playbook={playbook}
                        isAdded={existingPlaybookIds.has(playbook.id)}
                        isAdding={addingIds.has(playbook.id)}
                        isRecommended
                        onAdd={() => handleAddPlaybook(playbook.id)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* All Other Playbooks */}
              {otherPlaybooks.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-3">
                    All Playbooks
                  </h3>
                  <div className="space-y-2">
                    {otherPlaybooks.map((playbook) => (
                      <PlaybookListItem
                        key={playbook.id}
                        playbook={playbook}
                        isAdded={existingPlaybookIds.has(playbook.id)}
                        isAdding={addingIds.has(playbook.id)}
                        onAdd={() => handleAddPlaybook(playbook.id)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {filteredPlaybooks.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  No playbooks found matching your search
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface PlaybookListItemProps {
  playbook: MasterPlaybook;
  isAdded: boolean;
  isAdding: boolean;
  isRecommended?: boolean;
  onAdd: () => void;
}

function PlaybookListItem({ playbook, isAdded, isAdding, isRecommended, onAdd }: PlaybookListItemProps) {
  return (
    <div className={cn(
      'flex items-center justify-between p-4 rounded-lg border transition-all',
      isAdded 
        ? 'bg-muted/50 border-border' 
        : isRecommended 
          ? 'bg-accent/5 border-accent/20 hover:border-accent/40' 
          : 'bg-card border-border hover:border-primary/30'
    )}>
      <div className="flex-1 min-w-0 mr-4">
        <div className="flex items-center gap-2">
          <h4 className="font-medium text-foreground truncate">{playbook.title}</h4>
          {isRecommended && (
            <Badge variant="outline" className="shrink-0 text-xs bg-accent/10 text-accent border-accent/30">
              Recommended
            </Badge>
          )}
        </div>
        {playbook.description && (
          <p className="text-sm text-muted-foreground mt-1 line-clamp-1">
            {playbook.description}
          </p>
        )}
      </div>
      
      <Button
        variant={isAdded ? 'secondary' : 'accent'}
        size="sm"
        disabled={isAdded || isAdding}
        onClick={onAdd}
      >
        {isAdding ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : isAdded ? (
          <>
            <Check className="w-4 h-4 mr-1" />
            Added
          </>
        ) : (
          <>
            <Plus className="w-4 h-4 mr-1" />
            Add
          </>
        )}
      </Button>
    </div>
  );
}
