import { useState, useEffect } from 'react';
import { Star, ExternalLink, Play, Loader2, Pencil, Sparkles, MessageSquare, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { UserPlaybook } from '@/types/database';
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
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { DynamicBriefForm, ReadOnlyBrief } from './DynamicBriefForm';
import { Skeleton } from '@/components/ui/skeleton';
import { SchemaField, BriefSchema } from './types';
import { Input } from '@/components/ui/input';
import { BriefGraceChat } from './BriefGraceChat';
import { Badge } from '@/components/ui/badge';
import { getPlaybookImage } from '@/lib/playbook-images';

interface PlaybookModalProps {
  userPlaybook: UserPlaybook;
  userRole: 'founder' | 'doer' | 'doing_team' | 'admin';
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: () => void;
}

// Sample doer steps - in production, these could come from the playbook data
const getDoerSteps = (playbookTitle: string) => {
  // Default steps that apply to most playbooks
  const defaultSteps = [
    { number: 1, title: "Research", description: "Analyze your business and market for best approach" },
    { number: 2, title: "Design", description: "Create professional designs tailored to your brand" },
    { number: 3, title: "Develop", description: "Build out the complete deliverable with care" },
    { number: 4, title: "Deliver", description: "Send polished final work ready for your review" },
  ];

  // Customize based on playbook title keywords
  if (playbookTitle.toLowerCase().includes('social')) {
    return [
      { number: 1, title: "Competitor Research", description: "Analyze successful brands and trending content in your niche" },
      { number: 2, title: "Design Creative", description: "Create on-brand visuals and graphics that stand out" },
      { number: 3, title: "Write Captions", description: "Craft engaging, scroll-stopping copy for each post" },
      { number: 4, title: "Schedule Posts", description: "Upload across key socials, confirm scheduling plan" },
    ];
  }

  if (playbookTitle.toLowerCase().includes('email')) {
    return [
      { number: 1, title: "Strategy Review", description: "Analyze your audience and email goals" },
      { number: 2, title: "Write Copy", description: "Craft compelling subject lines and email content" },
      { number: 3, title: "Design Template", description: "Create beautiful, on-brand email designs" },
      { number: 4, title: "Setup Automation", description: "Configure email sequences in your platform" },
    ];
  }

  if (playbookTitle.toLowerCase().includes('funnel') || playbookTitle.toLowerCase().includes('landing')) {
    return [
      { number: 1, title: "Strategy", description: "Map out your conversion funnel flow" },
      { number: 2, title: "Design Pages", description: "Create high-converting landing page designs" },
      { number: 3, title: "Build Funnel", description: "Develop and integrate all funnel elements" },
      { number: 4, title: "Test & Launch", description: "QA testing and go-live support" },
    ];
  }

  return defaultSteps;
};

export function PlaybookModal({ userPlaybook, userRole, open, onOpenChange, onUpdate }: PlaybookModalProps) {
  const { toast } = useToast();
  const { profile } = useAuth();
  const playbook = userPlaybook.playbook;
  const [loading, setLoading] = useState(false);
  const [schemaLoading, setSchemaLoading] = useState(false);
  const [briefSchema, setBriefSchema] = useState<BriefSchema | null>(null);
  const [founderBriefSchema, setFounderBriefSchema] = useState<BriefSchema | null>(null);
  
  // Brief form state - dynamic based on schema
  const [briefAnswers, setBriefAnswers] = useState<Record<string, string | string[]>>({});

  // Output submission state
  const [outputLink, setOutputLink] = useState('');

  // Rating state
  const [rating, setRating] = useState(userPlaybook.founder_rating || 0);
  const [feedback, setFeedback] = useState(userPlaybook.founder_feedback || '');

  // Edit mode for founders to edit their brief after submission
  const [isEditingBrief, setIsEditingBrief] = useState(false);
  
  // View state - 'overview' or 'form'
  const [viewState, setViewState] = useState<'overview' | 'form'>('overview');
  
  // Grace chat state
  const [showGraceChat, setShowGraceChat] = useState(false);

  // Fetch brief schema when modal opens
  useEffect(() => {
    if (open && playbook?.id) {
      // Reset state when opening for a new playbook
      setBriefSchema(null);
      setFounderBriefSchema(null);
      setBriefAnswers({});
      setShowGraceChat(false);
      setIsEditingBrief(false);
      setViewState('overview');
      fetchBriefSchema();
      // Always fetch founder schema for displaying brief content to doers/admins
      if (userRole !== 'founder') {
        fetchFounderBriefSchema();
      }
      // Pre-populate brief answers if founder has existing brief content
      if (userRole === 'founder' && userPlaybook.brief_content) {
        setBriefAnswers(userPlaybook.brief_content as Record<string, string | string[]>);
      }
    }
  }, [open, playbook?.id, userRole, userPlaybook.brief_content]);

  const fetchBriefSchema = async () => {
    if (!playbook?.id) return;
    
    setSchemaLoading(true);
    try {
      const formType = userRole === 'founder' ? 'founder' : 'doer';
      
      const { data, error } = await supabase
        .from('playbook_brief_schemas')
        .select('*')
        .eq('playbook_id', playbook.id)
        .eq('form_type', formType)
        .maybeSingle();

      if (error) throw error;
      
      if (data && Array.isArray(data.schema) && data.schema.length > 0) {
        setBriefSchema({
          id: data.id,
          form_type: data.form_type as 'founder' | 'doer',
          schema: data.schema as unknown as SchemaField[],
        });
      } else {
        setBriefSchema(null);
      }
    } catch (error) {
      console.error('Error fetching brief schema:', error);
      setBriefSchema(null);
    } finally {
      setSchemaLoading(false);
    }
  };

  const fetchFounderBriefSchema = async () => {
    if (!playbook?.id) return;
    
    try {
      const { data, error } = await supabase
        .from('playbook_brief_schemas')
        .select('*')
        .eq('playbook_id', playbook.id)
        .eq('form_type', 'founder')
        .maybeSingle();

      if (error) return;
      
      if (data && Array.isArray(data.schema) && data.schema.length > 0) {
        setFounderBriefSchema({
          id: data.id,
          form_type: 'founder',
          schema: data.schema as unknown as SchemaField[],
        });
      }
    } catch (error) {
      console.error('Error fetching founder brief schema:', error);
    }
  };

  const handleBriefSubmit = async () => {
    setLoading(true);
    try {
      const updateData: any = {
        brief_content: briefAnswers,
        status: 'briefed_underway',
        updated_at: new Date().toISOString(),
      };

      if (profile?.assigned_doer && !userPlaybook.assigned_doer) {
        updateData.assigned_doer = profile.assigned_doer;
      }

      const { error } = await supabase
        .from('user_playbooks')
        .update(updateData)
        .eq('id', userPlaybook.id);

      if (error) throw error;

      toast({ title: isEditingBrief ? 'Brief updated successfully!' : 'Brief submitted successfully!' });
      setIsEditingBrief(false);
      onUpdate();
      onOpenChange(false);
    } catch (error) {
      toast({ title: 'Error submitting brief', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleOutputSubmit = async () => {
    if (!outputLink.trim()) {
      toast({ title: 'Please enter a valid URL', variant: 'destructive' });
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from('user_playbooks')
        .update({
          output_link: outputLink,
          status: 'completed',
          updated_at: new Date().toISOString(),
        })
        .eq('id', userPlaybook.id);

      if (error) throw error;

      toast({ title: 'Output submitted successfully!' });
      onUpdate();
      onOpenChange(false);
    } catch (error) {
      toast({ title: 'Error submitting output', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleRatingSubmit = async () => {
    if (rating === 0) {
      toast({ title: 'Please select a rating', variant: 'destructive' });
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from('user_playbooks')
        .update({
          founder_rating: rating,
          founder_feedback: feedback,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userPlaybook.id);

      if (error) throw error;

      toast({ title: 'Feedback submitted successfully!' });
      onUpdate();
      onOpenChange(false);
    } catch (error) {
      toast({ title: 'Error submitting feedback', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const hasAnyBriefContent = Object.values(briefAnswers).some(
    (v) => (Array.isArray(v) ? v.length > 0 : v?.toString().trim())
  );

  if (!playbook) return null;

  const doerSteps = getDoerSteps(playbook.title);
  const playbookImage = getPlaybookImage(playbook.title);
  const showBriefForm = userRole === 'founder' && (userPlaybook.status === 'to_be_briefed' || isEditingBrief);
  const shouldShowOverview = viewState === 'overview' && showBriefForm;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto p-0">
        <DialogHeader className="sr-only">
          <DialogTitle>{playbook.title}</DialogTitle>
          <DialogDescription>Playbook details and brief form</DialogDescription>
        </DialogHeader>

        {/* Founder: Brief Form View with Overview */}
        {shouldShowOverview ? (
          <div className="space-y-0">
            {/* Header Section */}
            <div className="p-6 pb-4 border-b">
              <Badge variant="outline" className="mb-3 bg-primary/5 text-primary border-primary/20">
                To Be Briefed
              </Badge>
              <h2 className="text-2xl font-bold text-foreground mb-4">{playbook.title}</h2>
              
              {/* Video/Image Preview with Thumbnail */}
              <div className="relative rounded-xl overflow-hidden bg-muted aspect-video max-w-md mx-auto">
                <img
                  src={playbookImage || '/placeholder.svg'}
                  alt={playbook.title}
                  className="w-full h-full object-cover"
                />
                {playbook.video_url && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <Button 
                      variant="secondary" 
                      size="lg" 
                      className="rounded-full w-16 h-16 p-0 bg-white/90 hover:bg-white shadow-lg"
                      onClick={() => window.open(playbook.video_url!, '_blank')}
                    >
                      <Play className="w-6 h-6 text-primary ml-1" />
                    </Button>
                    <span className="absolute bottom-3 right-3 bg-primary text-primary-foreground px-3 py-1 rounded-lg text-sm font-medium">
                      Watch Now
                    </span>
                  </div>
                )}
              </div>
              
              {playbook.description && (
                <p className="text-muted-foreground text-sm text-center mt-4 max-w-lg mx-auto">
                  {playbook.description}
                </p>
              )}
            </div>

            {/* Coach Grace CTA Banner */}
            <div 
              className="mx-6 mt-6 rounded-2xl overflow-hidden"
              style={{
                background: 'linear-gradient(135deg, #7C3AED 0%, #A855F7 50%, #D946EF 100%)',
              }}
            >
              <div className="flex flex-col md:flex-row items-center gap-4 p-6">
                {/* Image placeholder */}
                <div className="w-32 h-32 md:w-40 md:h-40 rounded-xl overflow-hidden shrink-0 bg-white/10">
                  <div className="w-full h-full flex items-center justify-center text-white/60">
                    <MessageSquare className="w-12 h-12" />
                  </div>
                </div>
                
                <div className="flex-1 text-center md:text-left">
                  <h3 className="text-xl md:text-2xl font-bold text-white mb-2">
                    Speak with Coach Grace to brief your {playbook.title.split(' ').slice(-2).join(' ')} now
                  </h3>
                  <p className="text-white/80 text-sm mb-4">
                    Start a conversation with Coach Grace and she'll create your brief and submit directly to your Doer so they can get to work!
                  </p>
                  <p className="text-white/60 text-xs">
                    Click "Speak with Coach Grace" in the bottom right hand pop-up on this page and let's get it done
                  </p>
                </div>
              </div>
            </div>

            {/* What Your Doer Will Do Section */}
            <div className="p-6">
              <div className="text-center mb-8">
                <h3 className="text-xl font-bold text-foreground mb-2">What your Doer will do...</h3>
                <p className="text-muted-foreground text-sm">
                  Your Doer will manage all the heavy lifting and send to you once ready for your feedback
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                {doerSteps.map((step) => (
                  <div key={step.number} className="text-center p-4">
                    <div className="text-3xl font-bold text-muted-foreground/30 mb-2">{step.number}</div>
                    <h4 className="font-semibold text-foreground text-sm mb-1">{step.title}</h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">{step.description}</p>
                  </div>
                ))}
              </div>

              {/* Start Briefing Button */}
              <div className="flex justify-center">
                <Button 
                  variant="accent"
                  size="lg"
                  className="px-8"
                  onClick={() => setViewState('form')}
                >
                  Start Briefing →
                </Button>
              </div>
            </div>
          </div>
        ) : (
          /* Form View or Other Views */
          <div className="p-6 space-y-6">
            {/* Back button when in form view for founders */}
            {viewState === 'form' && showBriefForm && (
              <Button 
                variant="ghost" 
                size="sm" 
                className="mb-2 -ml-2"
                onClick={() => setViewState('overview')}
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Overview
              </Button>
            )}

            {/* Title */}
            <div>
              <h2 className="text-xl font-bold">{playbook.title}</h2>
              {playbook.description && (
                <p className="text-muted-foreground text-sm mt-1">{playbook.description}</p>
              )}
            </div>

            {/* Video Preview for non-founder roles */}
            {playbook.video_url && userRole !== 'founder' && (
              <div className="aspect-video bg-muted rounded-lg flex items-center justify-center">
                <Button variant="secondary" size="lg">
                  <Play className="w-6 h-6 mr-2" />
                  Watch Video
                </Button>
              </div>
            )}

            {/* Existing Brief Content (Read-only for Doers) */}
            {userPlaybook.brief_content && (userRole === 'doer' || userRole === 'doing_team' || userRole === 'admin') && (
              <div className="space-y-4 p-4 bg-secondary/50 rounded-lg">
                <h4 className="font-medium">Brief from Founder</h4>
                {founderBriefSchema ? (
                  <ReadOnlyBrief 
                    schema={founderBriefSchema.schema} 
                    values={userPlaybook.brief_content as Record<string, string | string[]>} 
                  />
                ) : (
                  Object.entries(userPlaybook.brief_content as Record<string, string>).map(([key, value]) => (
                    <div key={key}>
                      <Label className="text-muted-foreground text-xs capitalize">
                        {key.replace(/([A-Z])/g, ' $1').trim()}
                      </Label>
                      <p className="text-sm mt-0.5">{value}</p>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Founder: Brief Form (new or edit mode) */}
            {userRole === 'founder' && (userPlaybook.status === 'to_be_briefed' || isEditingBrief) && (
              <div className="space-y-4">
                {/* Grace Chat Toggle */}
                {briefSchema && !showGraceChat && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="mb-4 border-accent/50 hover:bg-accent/10"
                    onClick={() => setShowGraceChat(true)}
                  >
                    <Sparkles className="w-4 h-4 mr-2 text-accent" />
                    Brief with Grace
                  </Button>
                )}
                
                {/* Grace Chat Panel */}
                {showGraceChat && briefSchema && (
                  <div className="mb-4">
                    <BriefGraceChat
                      playbookTitle={playbook.title}
                      playbookDescription={playbook.description || undefined}
                      schema={briefSchema.schema}
                      currentAnswers={briefAnswers}
                      onApplySuggestion={(fieldId, value) => {
                        setBriefAnswers(prev => ({ ...prev, [fieldId]: value }));
                      }}
                      onClose={() => setShowGraceChat(false)}
                    />
                  </div>
                )}

                {schemaLoading ? (
                  <div className="space-y-4">
                    <Skeleton className="h-6 w-48" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-6 w-48" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                ) : briefSchema ? (
                  <DynamicBriefForm
                    schema={briefSchema.schema}
                    values={briefAnswers}
                    onChange={setBriefAnswers}
                    disabled={loading}
                  />
                ) : (
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="objective">What's your main objective?</Label>
                      <Textarea
                        id="objective"
                        placeholder="Describe what you want to achieve..."
                        value={briefAnswers['objective'] as string || ''}
                        onChange={(e) => setBriefAnswers(prev => ({ ...prev, objective: e.target.value }))}
                        className="mt-1.5"
                      />
                    </div>

                    <div>
                      <Label htmlFor="additionalNotes">Additional notes (optional)</Label>
                      <Textarea
                        id="additionalNotes"
                        placeholder="Any other important details..."
                        value={briefAnswers['additionalNotes'] as string || ''}
                        onChange={(e) => setBriefAnswers(prev => ({ ...prev, additionalNotes: e.target.value }))}
                        className="mt-1.5"
                      />
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  {isEditingBrief && (
                    <Button 
                      variant="outline" 
                      className="flex-1" 
                      onClick={() => {
                        setIsEditingBrief(false);
                        setBriefAnswers(userPlaybook.brief_content as Record<string, string | string[]> || {});
                      }}
                      disabled={loading}
                    >
                      Cancel
                    </Button>
                  )}
                  <Button 
                    variant="accent" 
                    className="flex-1" 
                    onClick={handleBriefSubmit}
                    disabled={loading || !hasAnyBriefContent}
                  >
                    {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    {isEditingBrief ? 'Update Brief' : 'Submit Brief'}
                  </Button>
                </div>
              </div>
            )}

            {/* Founder: View submitted brief with edit option */}
            {userRole === 'founder' && userPlaybook.status === 'briefed_underway' && !isEditingBrief && userPlaybook.brief_content && (
              <div className="space-y-4 p-4 bg-secondary/50 rounded-lg">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium">Your Submitted Brief</h4>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => setIsEditingBrief(true)}
                  >
                    <Pencil className="w-4 h-4 mr-2" />
                    Edit Brief
                  </Button>
                </div>
                {briefSchema ? (
                  <ReadOnlyBrief 
                    schema={briefSchema.schema} 
                    values={userPlaybook.brief_content as Record<string, string | string[]>} 
                  />
                ) : (
                  Object.entries(userPlaybook.brief_content as Record<string, string>).map(([key, value]) => (
                    <div key={key}>
                      <Label className="text-muted-foreground text-xs capitalize">
                        {key.replace(/([A-Z])/g, ' $1').trim()}
                      </Label>
                      <p className="text-sm mt-0.5">{value}</p>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Doer: Submit Output */}
            {(userRole === 'doer' || userRole === 'doing_team' || userRole === 'admin') && userPlaybook.status === 'briefed_underway' && (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="outputLink">Submit Output Link</Label>
                  <p className="text-xs text-muted-foreground mb-2">
                    Enter a Google Doc, Loom, or other shareable link
                  </p>
                  <Input
                    id="outputLink"
                    type="url"
                    placeholder="https://docs.google.com/..."
                    value={outputLink}
                    onChange={(e) => setOutputLink(e.target.value)}
                  />
                </div>

                <Button 
                  variant="accent" 
                  className="w-full" 
                  onClick={handleOutputSubmit}
                  disabled={loading || !outputLink}
                >
                  {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Submit Output
                </Button>
              </div>
            )}

            {/* Show Output Link */}
            {userPlaybook.output_link && (
              <div className="p-4 bg-accent/10 rounded-lg">
                <Label>Output Link</Label>
                <a 
                  href={userPlaybook.output_link} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-accent hover:underline mt-1"
                >
                  <ExternalLink className="w-4 h-4" />
                  View Submitted Work
                </a>
              </div>
            )}

            {/* Founder: Rating & Feedback */}
            {userRole === 'founder' && userPlaybook.status === 'completed' && (
              <div className="space-y-4">
                <div>
                  <Label>Rate this work</Label>
                  <div className="flex items-center gap-1 mt-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className="p-1 transition-transform hover:scale-110"
                      >
                        <Star
                          className={cn(
                            'w-8 h-8 transition-colors',
                            star <= rating
                              ? 'fill-status-pending text-status-pending'
                              : 'text-muted hover:text-status-pending'
                          )}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <Label htmlFor="feedback">Feedback (optional)</Label>
                  <Textarea
                    id="feedback"
                    placeholder="Share your thoughts about the work..."
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    className="mt-1.5"
                  />
                </div>

                <Button 
                  variant="accent" 
                  className="w-full" 
                  onClick={handleRatingSubmit}
                  disabled={loading || rating === 0}
                >
                  {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Submit Rating
                </Button>
              </div>
            )}

            {/* Show existing rating */}
            {userPlaybook.founder_rating && userRole !== 'founder' && (
              <div className="p-4 bg-secondary/50 rounded-lg">
                <Label>Founder Rating</Label>
                <div className="flex items-center gap-1 mt-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={cn(
                        'w-5 h-5',
                        star <= userPlaybook.founder_rating!
                          ? 'fill-status-pending text-status-pending'
                          : 'text-muted'
                      )}
                    />
                  ))}
                </div>
                {userPlaybook.founder_feedback && (
                  <p className="text-sm text-muted-foreground mt-2">
                    "{userPlaybook.founder_feedback}"
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
