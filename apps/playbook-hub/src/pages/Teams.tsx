import { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { ArrowRight, MoreVertical, Bell, Plus } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/layout/PageHeader';
import { useToast } from '@/hooks/use-toast';
import { TeamBriefModal } from '@/components/teams/TeamBriefModal';
import { IncomingBriefsQueue } from '@/components/teams/IncomingBriefsQueue';
import { MyTeamRequests } from '@/components/teams/MyTeamRequests';

// Team images
import socialMediaImg from '@/assets/teams/social-media.png';
import onlineCourseImg from '@/assets/teams/online-course.png';
import funnelBuildingImg from '@/assets/teams/funnel-building.png';
import graphicDesignImg from '@/assets/teams/graphic-design.png';
import websitesImg from '@/assets/teams/websites.png';

interface BriefingQuestion {
  id: string;
  question: string;
  type: 'text' | 'textarea';
  required: boolean;
}

interface DoingTeam {
  id: string;
  name: string;
  description: string | null;
  display_order: number;
  briefing_questions: BriefingQuestion[] | null;
  team_leader_id: string | null;
  blueprint_step: {
    title: string;
  } | null;
}

// Map team names to their images
const getTeamImage = (teamName: string): string | null => {
  const nameLower = teamName.toLowerCase();
  if (nameLower.includes('social media')) return socialMediaImg;
  if (nameLower.includes('online course')) return onlineCourseImg;
  if (nameLower.includes('funnel')) return funnelBuildingImg;
  if (nameLower.includes('graphic design') || nameLower.includes('slidepack') || nameLower.includes('brand style')) return graphicDesignImg;
  if (nameLower.includes('website')) return websitesImg;
  return null;
};

// Get badge color based on blueprint step
const getBadgeStyle = (stepTitle: string): string => {
  const step = stepTitle.toLowerCase();
  if (step.includes('attract')) return 'bg-neon-lime text-black';
  if (step.includes('capture')) return 'bg-purple-500 text-white';
  if (step.includes('nurture')) return 'bg-blue-500 text-white';
  if (step.includes('convert')) return 'bg-orange-500 text-white';
  if (step.includes('deliver')) return 'bg-teal-500 text-white';
  if (step.includes('upsell')) return 'bg-pink-500 text-white';
  if (step.includes('referral')) return 'bg-amber-500 text-white';
  return 'bg-muted text-muted-foreground';
};

export default function Teams() {
  const { user, profile, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [teams, setTeams] = useState<DoingTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTeam, setSelectedTeam] = useState<DoingTeam | null>(null);
  const [isTeamLeader, setIsTeamLeader] = useState(false);
  const [requestsRefreshKey, setRequestsRefreshKey] = useState(0);

  useEffect(() => {
    if (user) {
      fetchTeams();
      checkIfTeamLeader();
    }
  }, [user]);

  const fetchTeams = async () => {
    try {
      const { data, error } = await supabase
        .from('doing_teams')
        .select('id, name, description, display_order, briefing_questions, team_leader_id, blueprint_step:blueprint_steps(title)')
        .eq('is_active', true)
        .order('display_order');

      if (error) throw error;
      setTeams((data || []) as unknown as DoingTeam[]);
    } catch (error) {
      console.error('Error fetching teams:', error);
      toast({
        title: 'Error',
        description: 'Failed to load doing teams.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const checkIfTeamLeader = async () => {
    if (!user) return;
    
    const { data } = await supabase
      .from('doing_teams')
      .select('id')
      .eq('team_leader_id', user.id)
      .limit(1);
    
    setIsTeamLeader((data?.length || 0) > 0);
  };

  const handleOpenBrief = (team: DoingTeam) => {
    if (!team.briefing_questions || team.briefing_questions.length === 0) {
      toast({
        title: 'No form available',
        description: 'This team does not have a request form configured yet.',
        variant: 'destructive',
      });
      return;
    }
    setSelectedTeam(team);
  };

  if (authLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(7)].map((_, i) => (
            <Skeleton key={i} className="h-72" />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  const filteredTeams = teams.filter((team) => {
    const query = searchQuery.toLowerCase();
    return (
      team.name.toLowerCase().includes(query) ||
      team.blueprint_step?.title?.toLowerCase().includes(query)
    );
  });

  return (
    <div className="p-4 lg:p-6">
      <PageHeader
        title="Doing Teams"
        subtitle="Click on a team to submit your request"
        search={{
          value: searchQuery,
          onChange: setSearchQuery,
          placeholder: "Search Project",
          inputClassName: "bg-[#F4F5FB]",
          className: "max-w-xs",
        }}
        topActions={
          <>
            <Button
              size="icon"
              variant="ghost"
              className="rounded-full h-9 w-9 bg-[#F4F5FB] text-muted-foreground hover:bg-[#E9EBF5]"
            >
              <Bell className="w-4 h-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="rounded-full h-9 w-9 bg-[#F4F5FB] text-muted-foreground hover:bg-[#E9EBF5]"
            >
              <MoreVertical className="w-4 h-4" />
            </Button>
          </>
        }
        bottomActions={
          <>
            <div className="flex -space-x-2">
              {["A", "K", "S"].map((initials) => (
                <div
                  key={initials}
                  className="w-8 h-8 rounded-full bg-muted border-2 border-white flex items-center justify-center text-[10px] font-semibold text-muted-foreground"
                >
                  {initials}
                </div>
              ))}
            </div>
            <span className="text-xs text-primary bg-primary/10 px-2 py-1 rounded-full font-medium">
              +11
            </span>
            <Button
              size="icon"
              variant="outline"
              className="rounded-full w-9 h-9 border-dashed border-primary text-primary hover:bg-primary/10"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </>
        }
        className="mb-6"
      />

      {/* My Requests Section */}
      <div className="mb-8">
        <MyTeamRequests refreshKey={requestsRefreshKey} />
      </div>

      {/* Team Leader Section - Incoming Briefs */}
      {isTeamLeader && (
        <div className="mb-8">
          <IncomingBriefsQueue />
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(7)].map((_, i) => (
            <Skeleton key={i} className="h-72" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTeams.map((team) => {
            const teamImage = getTeamImage(team.name);
            const blueprintStep = team.blueprint_step?.title || 'Attract Traffic';
            const badgeStyle = getBadgeStyle(blueprintStep);
            return (
              <Card
                key={team.id}
                className="overflow-hidden bg-card border rounded-2xl shadow-sm hover:shadow-lg transition-all"
              >
                <CardContent className="p-4 flex flex-col">
                  {/* Header with badge and menu */}
                  <div className="flex items-start justify-between mb-3">
                    <span className={`inline-block px-3 py-1 text-xs font-medium rounded-full ${badgeStyle}`}>
                      {blueprintStep}
                    </span>
                    <button className="text-muted-foreground hover:text-foreground p-1">
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Team name as title */}
                  <h3 className="font-bold text-foreground text-lg mb-3">
                    {team.name}
                  </h3>

                  {/* Image */}
                  <div className="h-36 w-full overflow-hidden rounded-lg bg-muted mb-4">
                    {teamImage ? (
                      <img 
                        src={teamImage} 
                        alt={team.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center">
                        <span className="text-muted-foreground text-sm">No preview</span>
                      </div>
                    )}
                  </div>

                  {/* Send Request button */}
                  <Button 
                    onClick={() => handleOpenBrief(team)}
                    className="w-full bg-neon-lime hover:bg-neon-lime/90 text-black font-semibold rounded-full"
                  >
                    Send a Request
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Native Brief Modal */}
      {selectedTeam && (
        <TeamBriefModal
          team={selectedTeam}
          open={!!selectedTeam}
          onOpenChange={(open) => !open && setSelectedTeam(null)}
          onSuccess={() => {
            setSelectedTeam(null);
            setRequestsRefreshKey((k) => k + 1);
            toast({ title: 'Your request has been submitted!' });
          }}
        />
      )}
    </div>
  );
}
