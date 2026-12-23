import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';

interface BriefingQuestion {
  id: string;
  question: string;
  type: 'text' | 'textarea';
  required: boolean;
}

interface TeamBriefModalProps {
  team: {
    id: string;
    name: string;
    briefing_questions: BriefingQuestion[] | null;
  };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function TeamBriefModal({ team, open, onOpenChange, onSuccess }: TeamBriefModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const questions = team.briefing_questions || [];

  const handleChange = (questionId: string, value: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: value }));
  };

  const isFormValid = () => {
    return questions.every(q => !q.required || answers[q.id]?.trim());
  };

  const handleSubmit = async () => {
    if (!user) {
      toast({ title: 'Please sign in to submit a request', variant: 'destructive' });
      return;
    }

    if (!isFormValid()) {
      toast({ title: 'Please fill in all required fields', variant: 'destructive' });
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from('doing_projects')
        .insert({
          title: `${team.name} Request`,
          assigned_team_id: team.id,
          founder_id: user.id,
          brief_answers: answers,
          status: 'active',
        });

      if (error) throw error;

      toast({ title: 'Request submitted successfully!' });
      setAnswers({});
      onOpenChange(false);
      onSuccess?.();
    } catch (error) {
      console.error('Error submitting brief:', error);
      toast({ title: 'Error submitting request', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">{team.name}</DialogTitle>
          <DialogDescription>
            Fill in the brief below to submit your request
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {questions.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No briefing questions configured for this team yet.
            </p>
          ) : (
            questions.map((q) => (
              <div key={q.id} className="space-y-2">
                <Label htmlFor={q.id}>
                  {q.question}
                  {q.required && <span className="text-destructive ml-1">*</span>}
                </Label>
                {q.type === 'textarea' ? (
                  <Textarea
                    id={q.id}
                    value={answers[q.id] || ''}
                    onChange={(e) => handleChange(q.id, e.target.value)}
                    placeholder="Enter your answer..."
                    className="min-h-[100px]"
                    disabled={loading}
                  />
                ) : (
                  <Input
                    id={q.id}
                    value={answers[q.id] || ''}
                    onChange={(e) => handleChange(q.id, e.target.value)}
                    placeholder="Enter your answer..."
                    disabled={loading}
                  />
                )}
              </div>
            ))
          )}

          <Button
            variant="accent"
            className="w-full mt-6"
            onClick={handleSubmit}
            disabled={loading || questions.length === 0 || !isFormValid()}
          >
            {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Submit Request
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
