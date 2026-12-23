import { useState, useEffect } from 'react';
import { MoreVertical, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import { UserPlaybook, PlaybookStatus, BlueprintStep } from '@/types/database';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PlaybookModal } from './PlaybookModal';
import { getPlaybookImage } from '@/lib/playbook-images';
import { supabase } from '@/integrations/supabase/client';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface PlaybookCardProps {
  userPlaybook: UserPlaybook;
  userRole: 'founder' | 'doer' | 'doing_team' | 'admin';
  onUpdate: () => void;
  showPriority?: boolean;
}

// Step badge colors mapped to step titles
const stepBadgeColors: Record<string, string> = {
  'Attract Traffic': 'bg-primary text-primary-foreground',
  'Capture Leads': 'bg-primary text-primary-foreground',
  'Nurture Leads': 'bg-primary text-primary-foreground',
  'Convert Sales': 'bg-primary text-primary-foreground',
  'Deliver Value': 'bg-primary text-primary-foreground',
  'Upsell & Cross-sell': 'bg-primary text-primary-foreground',
  'Referrals': 'bg-primary text-primary-foreground',
};

export function PlaybookCard({ userPlaybook, userRole, onUpdate }: PlaybookCardProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [blueprintStep, setBlueprintStep] = useState<BlueprintStep | null>(null);
  const playbook = userPlaybook.playbook;
  const playbookImage = playbook ? getPlaybookImage(playbook.title) : null;

  useEffect(() => {
    const fetchBlueprintStep = async () => {
      if (playbook?.default_blueprint_step) {
        const { data } = await supabase
          .from('blueprint_steps')
          .select('*')
          .eq('id', playbook.default_blueprint_step)
          .single();
        if (data) setBlueprintStep(data);
      }
    };
    fetchBlueprintStep();
  }, [playbook?.default_blueprint_step]);

  if (!playbook) return null;

  // Determine CTA button text based on status and role
  const getCtaText = () => {
    if (userRole === 'founder') {
      switch (userPlaybook.status) {
        case 'to_be_briefed':
          return 'Complete Brief →';
        case 'briefed_underway':
          return 'View Brief →';
        case 'completed':
          return 'View Project →';
        case 'awaiting_brief':
          return 'View Brief →';
        default:
          return 'View Details →';
      }
    } else {
      switch (userPlaybook.status) {
        case 'briefed_underway':
          return 'Submit Output →';
        case 'completed':
          return 'View Project →';
        default:
          return 'View Brief →';
      }
    }
  };

  const stepTitle = blueprintStep?.title || 'General';
  const badgeColor = stepBadgeColors[stepTitle] || 'bg-primary text-primary-foreground';

  return (
    <>
      <Card 
        className="group cursor-pointer transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 border-border/50 bg-card overflow-hidden"
        onClick={() => setModalOpen(true)}
      >
        <CardContent className="p-4">
          {/* Header with Step Badge and Menu */}
          <div className="flex items-start justify-between gap-2 mb-3">
            <Badge className={cn('text-xs font-medium px-3 py-1 rounded-full', badgeColor)}>
              {stepTitle}
            </Badge>
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-foreground">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                <DropdownMenuItem onClick={() => setModalOpen(true)}>
                  View Details
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Playbook Title */}
          <h3 className="font-semibold text-card-foreground text-base leading-tight mb-3 line-clamp-2 group-hover:text-primary transition-colors">
            {playbook.title}
          </h3>

          {/* Thumbnail Image */}
          {playbookImage && (
            <div className="relative h-32 rounded-lg overflow-hidden mb-4 bg-muted">
              <img
                src={playbookImage}
                alt={playbook.title}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </div>
          )}

          {/* Rating if completed */}
          {userPlaybook.founder_rating && (
            <div className="flex items-center gap-1 mb-3">
              {[...Array(5)].map((_, i) => (
                <Star 
                  key={i} 
                  className={cn(
                    'w-3 h-3',
                    i < userPlaybook.founder_rating! ? 'fill-amber-400 text-amber-400' : 'text-muted'
                  )} 
                />
              ))}
              <span className="text-xs text-muted-foreground ml-1">
                ({userPlaybook.founder_rating}/5)
              </span>
            </div>
          )}

          {/* CTA Button */}
          <Button 
            className="w-full bg-accent hover:bg-accent/90 text-accent-foreground font-medium"
            onClick={(e) => {
              e.stopPropagation();
              setModalOpen(true);
            }}
          >
            {getCtaText()}
          </Button>
        </CardContent>
      </Card>

      <PlaybookModal 
        userPlaybook={userPlaybook}
        userRole={userRole}
        open={modalOpen}
        onOpenChange={setModalOpen}
        onUpdate={onUpdate}
      />
    </>
  );
}
