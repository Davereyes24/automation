import { useState, useEffect } from 'react';
import { CheckCircle2, ExternalLink, Star, FileText, Clock } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';

interface CompletedProject {
  id: string;
  title: string;
  output_link: string | null;
  updated_at: string;
  user_playbook: {
    id: string;
    founder_rating: number | null;
    founder_feedback: string | null;
    playbook: {
      title: string;
      description: string | null;
    } | null;
  } | null;
}

export function CompletedDeliverables() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<CompletedProject[]>([]);

  useEffect(() => {
    if (user) {
      fetchCompletedProjects();
    }
  }, [user]);

  const fetchCompletedProjects = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('doing_projects')
        .select(`
          id,
          title,
          output_link,
          updated_at,
          user_playbook:user_playbooks(
            id,
            founder_rating,
            founder_feedback,
            playbook:master_playbooks(title, description)
          )
        `)
        .eq('founder_id', user.id)
        .eq('status', 'completed')
        .order('updated_at', { ascending: false })
        .limit(10);

      if (error) throw error;
      setProjects((data || []) as unknown as CompletedProject[]);
    } catch (error) {
      console.error('Error fetching completed projects:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (projects.length === 0) {
    return null; // Don't show the section if no completed projects
  }

  return (
    <Card className="border-accent/20 bg-gradient-to-br from-accent/5 to-transparent">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <CheckCircle2 className="w-5 h-5 text-accent" />
          Completed Deliverables
          <Badge variant="outline" className="ml-auto text-xs">
            {projects.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {projects.map((project) => (
          <div
            key={project.id}
            className="p-4 rounded-lg border border-border/50 bg-card hover:bg-muted/50 transition-colors"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-sm text-foreground truncate">
                  {project.user_playbook?.playbook?.title || project.title}
                </h4>
                {project.user_playbook?.playbook?.description && (
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                    {project.user_playbook.playbook.description}
                  </p>
                )}
                <div className="flex items-center gap-3 mt-2">
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    {formatDistanceToNow(new Date(project.updated_at), { addSuffix: true })}
                  </span>
                  {project.user_playbook?.founder_rating && (
                    <span className="flex items-center gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={cn(
                            'w-3 h-3',
                            i < project.user_playbook!.founder_rating!
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-muted'
                          )}
                        />
                      ))}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                {project.output_link ? (
                  <Button
                    size="sm"
                    variant="accent"
                    className="h-8 text-xs"
                    onClick={() => window.open(project.output_link!, '_blank')}
                  >
                    <ExternalLink className="w-3 h-3 mr-1.5" />
                    View
                  </Button>
                ) : (
                  <Badge variant="secondary" className="text-xs">
                    <FileText className="w-3 h-3 mr-1" />
                    No link
                  </Badge>
                )}
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
