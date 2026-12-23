import { useState, useEffect } from 'react';
import { Plus, Trash2, Save, GripVertical, ChevronDown, ChevronUp, Loader2, Search, Edit } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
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
  DialogFooter,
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
import { SchemaField } from '@/components/kanban/types';

interface MasterPlaybook {
  id: string;
  title: string;
}

interface BriefSchemaRecord {
  id: string;
  playbook_id: string;
  form_type: 'founder' | 'doer';
  schema: SchemaField[];
  playbook?: { title: string };
}

const FIELD_TYPES = [
  { value: 'short_text', label: 'Short Text' },
  { value: 'long_text', label: 'Long Text' },
  { value: 'long_text_xl', label: 'Long Text (Large)' },
  { value: 'single_select', label: 'Dropdown' },
  { value: 'multi_select', label: 'Multi-Select' },
  { value: 'radio', label: 'Radio Buttons' },
  { value: 'checkbox', label: 'Checkbox' },
];

export function BriefSchemaEditor() {
  const [playbooks, setPlaybooks] = useState<MasterPlaybook[]>([]);
  const [schemas, setSchemas] = useState<BriefSchemaRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [selectedPlaybook, setSelectedPlaybook] = useState<string>('');
  const [selectedFormType, setSelectedFormType] = useState<'founder' | 'doer'>('founder');
  const [editingSchema, setEditingSchema] = useState<BriefSchemaRecord | null>(null);
  const [fields, setFields] = useState<SchemaField[]>([]);
  const [expandedFields, setExpandedFields] = useState<Set<number>>(new Set());

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [playbooksRes, schemasRes] = await Promise.all([
        supabase.from('master_playbooks').select('id, title').order('title'),
        supabase.from('playbook_brief_schemas')
          .select('id, playbook_id, form_type, schema, playbook:master_playbooks(title)')
          .order('created_at', { ascending: false }),
      ]);

      if (playbooksRes.data) setPlaybooks(playbooksRes.data);
      if (schemasRes.data) {
        setSchemas(schemasRes.data.map(s => ({
          ...s,
          form_type: s.form_type as 'founder' | 'doer',
          schema: s.schema as unknown as SchemaField[],
        })));
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const openEditor = (schema?: BriefSchemaRecord) => {
    if (schema) {
      setEditingSchema(schema);
      setSelectedPlaybook(schema.playbook_id);
      setSelectedFormType(schema.form_type);
      setFields([...schema.schema]);
    } else {
      setEditingSchema(null);
      setSelectedPlaybook('');
      setSelectedFormType('founder');
      setFields([]);
    }
    setExpandedFields(new Set());
    setEditorOpen(true);
  };

  const addField = (type: 'field' | 'section') => {
    const newId = Date.now();
    if (type === 'section') {
      setFields([...fields, { id: newId, type: 'section', title: '', description: '' }]);
    } else {
      setFields([...fields, { 
        id: newId, 
        question: '', 
        description: '', 
        field_type: 'short_text',
        options: [],
        required: false,
      }]);
    }
    setExpandedFields(prev => new Set([...prev, fields.length]));
  };

  const updateField = (index: number, updates: Partial<SchemaField>) => {
    setFields(fields.map((f, i) => i === index ? { ...f, ...updates } : f));
  };

  const removeField = (index: number) => {
    setFields(fields.filter((_, i) => i !== index));
  };

  const moveField = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === fields.length - 1) return;
    
    const newFields = [...fields];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    [newFields[index], newFields[targetIndex]] = [newFields[targetIndex], newFields[index]];
    setFields(newFields);
  };

  const toggleFieldExpanded = (index: number) => {
    setExpandedFields(prev => {
      const newSet = new Set(prev);
      if (newSet.has(index)) {
        newSet.delete(index);
      } else {
        newSet.add(index);
      }
      return newSet;
    });
  };

  const handleSave = async () => {
    if (!selectedPlaybook) {
      toast.error('Please select a playbook');
      return;
    }

    setSaving(true);
    try {
      // Clean up fields - ensure proper IDs
      const cleanedFields = fields.map((f, i) => ({
        ...f,
        id: i + 1,
      }));

      if (editingSchema) {
        const { error } = await supabase
          .from('playbook_brief_schemas')
          .update({ 
            schema: JSON.parse(JSON.stringify(cleanedFields)), 
            updated_at: new Date().toISOString() 
          })
          .eq('id', editingSchema.id);

        if (error) throw error;
        toast.success('Schema updated successfully');
      } else {
        // Check if schema already exists
        const existing = schemas.find(
          s => s.playbook_id === selectedPlaybook && s.form_type === selectedFormType
        );

        if (existing) {
          toast.error('A schema already exists for this playbook and form type. Edit the existing one.');
          setSaving(false);
          return;
        }

        const { error } = await supabase
          .from('playbook_brief_schemas')
          .insert([{
            playbook_id: selectedPlaybook,
            form_type: selectedFormType,
            schema: JSON.parse(JSON.stringify(cleanedFields)),
          }]);

        if (error) throw error;
        toast.success('Schema created successfully');
      }

      setEditorOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error saving schema:', error);
      toast.error('Failed to save schema');
    } finally {
      setSaving(false);
    }
  };

  const deleteSchema = async (schemaId: string) => {
    try {
      const { error } = await supabase
        .from('playbook_brief_schemas')
        .delete()
        .eq('id', schemaId);

      if (error) throw error;
      toast.success('Schema deleted');
      fetchData();
    } catch (error) {
      console.error('Error deleting schema:', error);
      toast.error('Failed to delete schema');
    }
  };

  const filteredSchemas = schemas.filter(s =>
    s.playbook?.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.form_type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Group schemas by playbook
  const groupedSchemas = filteredSchemas.reduce((acc, schema) => {
    const key = schema.playbook_id;
    if (!acc[key]) {
      acc[key] = { title: schema.playbook?.title || 'Unknown', schemas: [] };
    }
    acc[key].schemas.push(schema);
    return acc;
  }, {} as Record<string, { title: string; schemas: BriefSchemaRecord[] }>);

  if (loading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search playbooks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={() => openEditor()}>
          <Plus className="w-4 h-4 mr-2" />
          New Schema
        </Button>
      </div>

      {/* Schema List */}
      <div className="space-y-3">
        {Object.entries(groupedSchemas).length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No brief schemas found. Create one to get started.
            </CardContent>
          </Card>
        ) : (
          Object.entries(groupedSchemas).map(([playbookId, { title, schemas: playbookSchemas }]) => (
            <Card key={playbookId}>
              <CardHeader className="py-3">
                <CardTitle className="text-sm font-medium">{title}</CardTitle>
              </CardHeader>
              <CardContent className="pt-0 pb-3">
                <div className="flex flex-wrap gap-2">
                  {playbookSchemas.map(schema => (
                    <div 
                      key={schema.id} 
                      className="flex items-center gap-2 px-3 py-1.5 bg-secondary rounded-lg"
                    >
                      <Badge variant={schema.form_type === 'founder' ? 'default' : 'secondary'}>
                        {schema.form_type}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {schema.schema.filter(f => !f.type).length} fields
                      </span>
                      <Button 
                        size="sm" 
                        variant="ghost" 
                        className="h-6 w-6 p-0"
                        onClick={() => openEditor(schema)}
                      >
                        <Edit className="w-3 h-3" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-destructive">
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Schema?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will permanently delete the {schema.form_type} brief schema for "{title}".
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => deleteSchema(schema.id)}>
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Editor Dialog */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingSchema ? 'Edit Brief Schema' : 'Create Brief Schema'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Playbook & Form Type Selection */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Playbook</Label>
                <Select 
                  value={selectedPlaybook} 
                  onValueChange={setSelectedPlaybook}
                  disabled={!!editingSchema}
                >
                  <SelectTrigger className="bg-background">
                    <SelectValue placeholder="Select a playbook..." />
                  </SelectTrigger>
                  <SelectContent className="bg-background max-h-64 z-50">
                    {playbooks.map(p => (
                      <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Form Type</Label>
                <Select 
                  value={selectedFormType} 
                  onValueChange={(v) => setSelectedFormType(v as 'founder' | 'doer')}
                  disabled={!!editingSchema}
                >
                  <SelectTrigger className="bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-background z-50">
                    <SelectItem value="founder">Founder Brief</SelectItem>
                    <SelectItem value="doer">Doer Output</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Fields */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Form Fields</Label>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => addField('section')}>
                    <Plus className="w-3 h-3 mr-1" />
                    Section
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => addField('field')}>
                    <Plus className="w-3 h-3 mr-1" />
                    Field
                  </Button>
                </div>
              </div>

              {fields.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg">
                  No fields yet. Add a section or field to get started.
                </div>
              ) : (
                <div className="space-y-2">
                  {fields.map((field, index) => (
                    <FieldEditor
                      key={`${field.id}-${index}`}
                      field={field}
                      index={index}
                      expanded={expandedFields.has(index)}
                      onToggle={() => toggleFieldExpanded(index)}
                      onChange={(updates) => updateField(index, updates)}
                      onRemove={() => removeField(index)}
                      onMoveUp={() => moveField(index, 'up')}
                      onMoveDown={() => moveField(index, 'down')}
                      isFirst={index === 0}
                      isLast={index === fields.length - 1}
                      allFields={fields}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving || !selectedPlaybook}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingSchema ? 'Update Schema' : 'Create Schema'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface FieldEditorProps {
  field: SchemaField;
  index: number;
  expanded: boolean;
  onToggle: () => void;
  onChange: (updates: Partial<SchemaField>) => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  isFirst: boolean;
  isLast: boolean;
  allFields: SchemaField[];
}

function FieldEditor({
  field,
  index,
  expanded,
  onToggle,
  onChange,
  onRemove,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
  allFields,
}: FieldEditorProps) {
  const isSection = field.type === 'section';
  const hasOptions = field.field_type === 'single_select' || field.field_type === 'multi_select' || field.field_type === 'radio';

  // Get previous question fields for conditional logic
  const previousFields = allFields.slice(0, index).filter(f => !f.type);

  return (
    <div className={`border rounded-lg ${isSection ? 'bg-muted/50' : 'bg-background'}`}>
      {/* Header */}
      <div 
        className="flex items-center gap-2 p-3 cursor-pointer"
        onClick={onToggle}
      >
        <GripVertical className="w-4 h-4 text-muted-foreground" />
        <Badge variant={isSection ? 'outline' : 'secondary'} className="text-xs">
          {isSection ? 'Section' : field.field_type || 'field'}
        </Badge>
        <span className="flex-1 text-sm truncate">
          {isSection ? field.title || 'Untitled Section' : field.question || 'Untitled Question'}
        </span>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            className="h-6 w-6 p-0"
            onClick={(e) => { e.stopPropagation(); onMoveUp(); }}
            disabled={isFirst}
          >
            <ChevronUp className="w-3 h-3" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-6 w-6 p-0"
            onClick={(e) => { e.stopPropagation(); onMoveDown(); }}
            disabled={isLast}
          >
            <ChevronDown className="w-3 h-3" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-6 w-6 p-0 text-destructive"
            onClick={(e) => { e.stopPropagation(); onRemove(); }}
          >
            <Trash2 className="w-3 h-3" />
          </Button>
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </div>

      {/* Expanded Content */}
      {expanded && (
        <div className="p-3 pt-0 space-y-3 border-t">
          {isSection ? (
            <>
              <div>
                <Label className="text-xs">Section Title</Label>
                <Input
                  value={field.title || ''}
                  onChange={(e) => onChange({ title: e.target.value })}
                  placeholder="e.g., About Your Business"
                />
              </div>
              <div>
                <Label className="text-xs">Description (optional)</Label>
                <Textarea
                  value={field.description || ''}
                  onChange={(e) => onChange({ description: e.target.value })}
                  placeholder="Additional context for this section..."
                  className="min-h-[60px]"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <Label className="text-xs">Question</Label>
                <Input
                  value={field.question || ''}
                  onChange={(e) => onChange({ question: e.target.value })}
                  placeholder="e.g., What is your target audience?"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Field Type</Label>
                  <Select
                    value={field.field_type || 'short_text'}
                    onValueChange={(v) => onChange({ field_type: v as SchemaField['field_type'] })}
                  >
                    <SelectTrigger className="bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-background z-50">
                      {FIELD_TYPES.map(ft => (
                        <SelectItem key={ft.value} value={ft.value}>{ft.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end gap-2">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={field.required || false}
                      onChange={(e) => onChange({ required: e.target.checked })}
                      className="rounded"
                    />
                    Required
                  </label>
                </div>
              </div>
              <div>
                <Label className="text-xs">Help Text (optional)</Label>
                <Input
                  value={field.description || ''}
                  onChange={(e) => onChange({ description: e.target.value })}
                  placeholder="Additional guidance for this field..."
                />
              </div>

              {/* Options for select fields */}
              {hasOptions && (
                <div>
                  <Label className="text-xs">Options (one per line)</Label>
                  <Textarea
                    value={(field.options || []).join('\n')}
                    onChange={(e) => onChange({ options: e.target.value.split('\n').filter(Boolean) })}
                    placeholder="Option 1&#10;Option 2&#10;Option 3"
                    className="min-h-[80px]"
                  />
                </div>
              )}

              {/* Conditional Logic */}
              {previousFields.length > 0 && (
                <div className="space-y-2 p-2 bg-muted/50 rounded">
                  <Label className="text-xs">Conditional Display (optional)</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Select
                      value={field.conditional?.field?.toString() || 'none'}
                      onValueChange={(v) => {
                        if (v === 'none') {
                          onChange({ conditional: undefined });
                        } else {
                          onChange({ 
                            conditional: { 
                              field: parseInt(v) || v, 
                              value: field.conditional?.value || '' 
                            } 
                          });
                        }
                      }}
                    >
                      <SelectTrigger className="bg-background text-xs">
                        <SelectValue placeholder="Show when..." />
                      </SelectTrigger>
                      <SelectContent className="bg-background z-50">
                        <SelectItem value="none">Always show</SelectItem>
                        {previousFields.map((pf, i) => (
                          <SelectItem key={pf.id} value={pf.id.toString()}>
                            Q{i + 1}: {(pf.question || '').slice(0, 30)}...
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {field.conditional && (
                      <Input
                        value={field.conditional.value || ''}
                        onChange={(e) => onChange({ 
                          conditional: { ...field.conditional!, value: e.target.value } 
                        })}
                        placeholder="equals this value..."
                        className="text-xs"
                      />
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}