import { useState, useEffect } from 'react';
import { Plus, Pencil, BookOpen, Target, ArrowUpDown } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';

interface MasterPlaybook {
  id: string;
  title: string;
  description: string | null;
  default_blueprint_step: string | null;
  recommended_categories: string[] | null;
  suggested_build_order: number | null;
  assigned_team_id: string | null;
  created_at: string;
}

interface BlueprintStep {
  id: string;
  step_number: number;
  title: string;
}

interface FounderCategory {
  id: string;
  code: string;
  industry: string;
  stage: string;
}

interface DoingTeam {
  id: string;
  name: string;
}

export function PlaybookManager() {
  const [playbooks, setPlaybooks] = useState<MasterPlaybook[]>([]);
  const [blueprintSteps, setBlueprintSteps] = useState<BlueprintStep[]>([]);
  const [categories, setCategories] = useState<FounderCategory[]>([]);
  const [teams, setTeams] = useState<DoingTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlaybook, setEditingPlaybook] = useState<MasterPlaybook | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    default_blueprint_step: '',
    recommended_categories: [] as string[],
    suggested_build_order: 100,
    assigned_team_id: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [playbooksRes, stepsRes, categoriesRes, teamsRes] = await Promise.all([
        supabase.from('master_playbooks').select('*').order('suggested_build_order'),
        supabase.from('blueprint_steps').select('*').order('step_number'),
        supabase.from('founder_categories').select('*').order('code'),
        supabase.from('doing_teams').select('id, name').eq('is_active', true).order('name'),
      ]);

      if (playbooksRes.data) setPlaybooks(playbooksRes.data);
      if (stepsRes.data) setBlueprintSteps(stepsRes.data);
      if (categoriesRes.data) setCategories(categoriesRes.data);
      if (teamsRes.data) setTeams(teamsRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const openAddModal = () => {
    setEditingPlaybook(null);
    setFormData({
      title: '',
      description: '',
      default_blueprint_step: '',
      recommended_categories: [],
      suggested_build_order: 100,
      assigned_team_id: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (playbook: MasterPlaybook) => {
    setEditingPlaybook(playbook);
    setFormData({
      title: playbook.title,
      description: playbook.description || '',
      default_blueprint_step: playbook.default_blueprint_step || '',
      recommended_categories: playbook.recommended_categories || [],
      suggested_build_order: playbook.suggested_build_order || 100,
      assigned_team_id: playbook.assigned_team_id || '',
    });
    setModalOpen(true);
  };

  const toggleCategory = (code: string) => {
    setFormData((prev) => ({
      ...prev,
      recommended_categories: prev.recommended_categories.includes(code)
        ? prev.recommended_categories.filter((c) => c !== code)
        : [...prev.recommended_categories, code],
    }));
  };

  const handleSave = async () => {
    if (!formData.title) {
      toast.error('Please enter a title');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: formData.title,
        description: formData.description || null,
        default_blueprint_step: formData.default_blueprint_step || null,
        recommended_categories: formData.recommended_categories,
        suggested_build_order: formData.suggested_build_order,
        assigned_team_id: formData.assigned_team_id || null,
      };

      if (editingPlaybook) {
        const { error } = await supabase
          .from('master_playbooks')
          .update(payload)
          .eq('id', editingPlaybook.id);

        if (error) throw error;
        toast.success('Playbook updated successfully');
      } else {
        const { error } = await supabase
          .from('master_playbooks')
          .insert(payload);

        if (error) throw error;
        toast.success('Playbook created successfully');
      }

      setModalOpen(false);
      fetchData();
    } catch (error: any) {
      console.error('Error saving playbook:', error);
      toast.error(error.message || 'Failed to save playbook');
    } finally {
      setSaving(false);
    }
  };

  const getStepTitle = (stepId: string | null) => {
    if (!stepId) return '-';
    const step = blueprintSteps.find((s) => s.id === stepId);
    return step ? `${step.step_number}. ${step.title}` : '-';
  };

  const getTeamName = (teamId: string | null) => {
    if (!teamId) return '-';
    const team = teams.find((t) => t.id === teamId);
    return team?.name || '-';
  };

  // Group categories by industry for the form
  const groupedCategories = categories.reduce((acc, cat) => {
    if (!acc[cat.industry]) {
      acc[cat.industry] = [];
    }
    acc[cat.industry].push(cat);
    return acc;
  }, {} as Record<string, FounderCategory[]>);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <BookOpen className="w-5 h-5" />
            Master Playbooks
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Configure playbooks with categories and build order
          </p>
        </div>
        <Button onClick={openAddModal}>
          <Plus className="w-4 h-4 mr-2" />
          Add Playbook
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">
                  <ArrowUpDown className="w-4 h-4" />
                </TableHead>
                <TableHead>Title</TableHead>
                <TableHead className="hidden lg:table-cell">Blueprint Step</TableHead>
                <TableHead className="hidden md:table-cell">Recommended For</TableHead>
                <TableHead className="hidden lg:table-cell">Team</TableHead>
                <TableHead className="w-20 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Loading playbooks...
                  </TableCell>
                </TableRow>
              ) : playbooks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No playbooks found.
                  </TableCell>
                </TableRow>
              ) : (
                playbooks.map((playbook) => (
                  <TableRow key={playbook.id}>
                    <TableCell>
                      <Badge variant="outline" className="font-mono">
                        {playbook.suggested_build_order || '-'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{playbook.title}</div>
                        {playbook.description && (
                          <div className="text-xs text-muted-foreground line-clamp-1">
                            {playbook.description}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm">
                      {getStepTitle(playbook.default_blueprint_step)}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {(playbook.recommended_categories || []).slice(0, 4).map((code) => (
                          <Badge key={code} variant="secondary" className="text-xs">
                            {code}
                          </Badge>
                        ))}
                        {(playbook.recommended_categories || []).length > 4 && (
                          <Badge variant="outline" className="text-xs">
                            +{(playbook.recommended_categories || []).length - 4}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                      {getTeamName(playbook.assigned_team_id)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditModal(playbook)}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add/Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingPlaybook ? 'Edit Playbook' : 'Add New Playbook'}
            </DialogTitle>
            <DialogDescription>
              Configure playbook settings, categories, and routing.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                placeholder="e.g., Cart Abandonment Sequence"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Brief description of this playbook"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={2}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Blueprint Step</Label>
                <Select
                  value={formData.default_blueprint_step}
                  onValueChange={(v) => setFormData({ ...formData, default_blueprint_step: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select step" />
                  </SelectTrigger>
                  <SelectContent>
                    {blueprintSteps.map((step) => (
                      <SelectItem key={step.id} value={step.id}>
                        {step.step_number}. {step.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="build_order">Build Priority</Label>
                <Input
                  id="build_order"
                  type="number"
                  min={1}
                  max={999}
                  value={formData.suggested_build_order}
                  onChange={(e) =>
                    setFormData({ ...formData, suggested_build_order: parseInt(e.target.value) || 100 })
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Assigned Team</Label>
              <Select
                value={formData.assigned_team_id}
                onValueChange={(v) => setFormData({ ...formData, assigned_team_id: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select team for routing" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">No team assigned</SelectItem>
                  {teams.map((team) => (
                    <SelectItem key={team.id} value={team.id}>
                      {team.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <Label className="flex items-center gap-2">
                <Target className="w-4 h-4" />
                Recommended For Categories
              </Label>
              <div className="border rounded-lg p-4 space-y-4 max-h-64 overflow-y-auto">
                {Object.entries(groupedCategories).map(([industry, cats]) => (
                  <div key={industry}>
                    <div className="text-sm font-medium text-muted-foreground mb-2">
                      {industry}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {cats.map((cat) => (
                        <label
                          key={cat.id}
                          className="flex items-center gap-2 cursor-pointer"
                        >
                          <Checkbox
                            checked={formData.recommended_categories.includes(cat.code)}
                            onCheckedChange={() => toggleCategory(cat.code)}
                          />
                          <span className="text-sm">
                            {cat.code} ({cat.stage})
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="text-xs text-muted-foreground">
                Selected: {formData.recommended_categories.length} categories
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : editingPlaybook ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
