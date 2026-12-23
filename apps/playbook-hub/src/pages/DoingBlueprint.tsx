import { useState, useEffect } from "react";
import { Navigate, Link } from "react-router-dom";
import { Check, BookOpen, X, Clock, FileText, CheckCircle2, Bell, MoreVertical, Plus, Star, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { PlaybookModal } from "@/components/kanban/PlaybookModal";
import { UserPlaybook as FullUserPlaybook } from "@/types/database";
import { getPlaybookImage } from "@/lib/playbook-images";
import { PageHeader } from "@/components/layout/PageHeader";

// Import step icons
import step0Icon from "@/assets/steps/step-0-founder-strategy.png";
import step1Icon from "@/assets/steps/step-1-attract.png";
import step2Icon from "@/assets/steps/step-2-capture.png";
import step3Icon from "@/assets/steps/step-3-nurture.png";
import step4Icon from "@/assets/steps/step-4-convert.png";
import step5Icon from "@/assets/steps/step-5-deliver.png";
import step6Icon from "@/assets/steps/step-6-upsell.png";
import step7Icon from "@/assets/steps/step-7-referrals.png";
import arrowConnector from "@/assets/steps/arrow-connector.png";
interface BlueprintStep {
  id: string;
  step_number: number;
  title: string;
  description: string | null;
}
interface MasterPlaybook {
  id: string;
  title: string;
  description: string | null;
  default_blueprint_step: string | null;
  recommended_categories: string[] | null;
  suggested_build_order: number | null;
}
interface UserPlaybook {
  id: string;
  playbook_id: string;
  status: string;
  playbook: {
    id: string;
    title: string;
    description: string | null;
    default_blueprint_step: string | null;
    recommended_categories: string[] | null;
    suggested_build_order: number | null;
  } | null;
}
interface StepProgress {
  stepId: string;
  total: number;
  completed: number;
  percentage: number;
}
const stepImages = [step0Icon, step1Icon, step2Icon, step3Icon, step4Icon, step5Icon, step6Icon, step7Icon];
const statusConfig: Record<string, {
  label: string;
  color: string;
  icon: React.ElementType;
}> = {
  to_be_briefed: {
    label: "To Brief",
    color: "bg-muted text-muted-foreground",
    icon: FileText
  },
  awaiting_brief: {
    label: "Awaiting",
    color: "bg-yellow-100 text-yellow-800",
    icon: Clock
  },
  briefed_underway: {
    label: "In Progress",
    color: "bg-primary/10 text-primary",
    icon: Clock
  },
  completed: {
    label: "Completed",
    color: "bg-accent/20 text-accent-foreground",
    icon: CheckCircle2
  }
};
const stepLabels = ["Founder Strategy", "Attract Traffic", "Capture Leads", "Nurture Relationships", "Convert to Cash", "Deliver + Delight", "Upsell + Cross-sell", "Referrals + Testimonials"];
const stepPillColors = ["#E5E5E5",
// Step 0 - Founder Strategy - neutral gray
"#9BFD0069",
// Step 1 - green
"#CFCFCF59",
// Step 2 - gray
"#C2CFF49C",
// Step 3 - light blue
"#E9E2FFDB",
// Step 4 - lavender
"#BBA6FF8A",
// Step 5 - purple
"#536AFF54",
// Step 6 - blue
"#DADBE5" // Step 7 - light gray
];
export default function DoingBlueprint() {
  const {
    user,
    profile,
    loading: authLoading
  } = useAuth();
  const [blueprintSteps, setBlueprintSteps] = useState<BlueprintStep[]>([]);
  const [masterPlaybooks, setMasterPlaybooks] = useState<MasterPlaybook[]>([]);
  const [userPlaybooks, setUserPlaybooks] = useState<UserPlaybook[]>([]);
  const [selectedStep, setSelectedStep] = useState<string | null>(null);
  const [stepProgress, setStepProgress] = useState<Map<string, StepProgress>>(new Map());
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [addingPlaybook, setAddingPlaybook] = useState<string | null>(null);
  const [removingPlaybook, setRemovingPlaybook] = useState<string | null>(null);
  const [selectedPlaybook, setSelectedPlaybook] = useState<FullUserPlaybook | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // View toggle state: true = Roadmap view, false = Blueprint view
  const [isRoadmapView, setIsRoadmapView] = useState(true);

  // Category-specific playbook ordering
  const [categoryOrders, setCategoryOrders] = useState<Map<string, number>>(new Map());

  // User's founder category for filtering recommended playbooks
  const founderCategory = profile?.founder_category;
  useEffect(() => {
    fetchData();
  }, [user]);

  // Fetch category-specific ordering when founder category changes
  useEffect(() => {
    const fetchOrdering = async () => {
      if (!founderCategory) return;
      const {
        data
      } = await supabase.from("playbook_category_orders").select("playbook_id, display_order").eq("category_code", founderCategory).order("display_order");
      if (data) {
        const orderMap = new Map<string, number>();
        data.forEach(item => orderMap.set(item.playbook_id, item.display_order));
        setCategoryOrders(orderMap);
      }
    };
    fetchOrdering();
  }, [founderCategory]);
  const fetchData = async () => {
    if (!user) return;
    try {
      // Fetch blueprint steps
      const {
        data: steps
      } = await supabase.from("blueprint_steps").select("*").order("step_number");

      // Fetch all master playbooks with recommended_categories
      const {
        data: playbooks
      } = await supabase.from("master_playbooks").select("id, title, description, default_blueprint_step, recommended_categories, suggested_build_order").order("suggested_build_order");

      // Fetch user's playbooks with full details
      const {
        data: userPlaybooksData
      } = await supabase.from("user_playbooks").select(`
          id,
          status,
          playbook_id,
          brief_content,
          output_link,
          founder_rating,
          founder_feedback,
          assigned_doer,
          user_id,
          created_at,
          updated_at,
          playbook:master_playbooks(id, title, description, default_blueprint_step, video_url, recommended_categories, suggested_build_order)
        `).eq("user_id", user.id);
      if (steps) {
        setBlueprintSteps(steps as BlueprintStep[]);
      }
      if (playbooks) {
        setMasterPlaybooks(playbooks as MasterPlaybook[]);
      }
      if (userPlaybooksData) {
        setUserPlaybooks(userPlaybooksData as UserPlaybook[]);

        // Calculate progress per step
        const progressMap = new Map<string, StepProgress>();
        steps?.forEach(step => {
          const stepUserPlaybooks = userPlaybooksData.filter(p => p.playbook?.default_blueprint_step === step.id);
          const completed = stepUserPlaybooks.filter(p => p.status === "completed").length;
          const total = stepUserPlaybooks.length;
          progressMap.set(step.id, {
            stepId: step.id,
            total,
            completed,
            percentage: total > 0 ? Math.round(completed / total * 100) : 0
          });
        });
        setStepProgress(progressMap);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };
  const addPlaybookToUser = async (playbookId: string) => {
    if (!user) return;
    setAddingPlaybook(playbookId);
    try {
      const {
        error
      } = await supabase.from("user_playbooks").insert({
        user_id: user.id,
        playbook_id: playbookId,
        status: "to_be_briefed"
      });
      if (error) throw error;
      toast.success("Playbook added successfully!");
      fetchData();
    } catch (error) {
      console.error("Error adding playbook:", error);
      toast.error("Failed to add playbook");
    } finally {
      setAddingPlaybook(null);
    }
  };
  const removePlaybookFromUser = async (userPlaybookId: string) => {
    if (!user) return;
    setRemovingPlaybook(userPlaybookId);
    try {
      const {
        error
      } = await supabase.from("user_playbooks").delete().eq("id", userPlaybookId).eq("user_id", user.id);
      if (error) throw error;
      toast.success("Playbook removed successfully!");
      fetchData();
    } catch (error) {
      console.error("Error removing playbook:", error);
      toast.error("Failed to remove playbook");
    } finally {
      setRemovingPlaybook(null);
    }
  };
  if (authLoading) {
    return <div className="p-6 space-y-6">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-64" />
      </div>;
  }
  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  // Create a virtual "Founder Strategy" step for display
  const founderStrategyStep = {
    id: "founder-strategy",
    step_number: 0,
    title: "Founder Strategy",
    description: "Playbooks based on your founder category"
  };

  // Combine Founder Strategy with blueprint steps for display
  const allDisplaySteps = [founderStrategyStep, ...blueprintSteps];

  // Get user's playbook IDs for checking if already added
  const userPlaybookIds = new Set(userPlaybooks.map(up => up.playbook_id));

  // Helper to check if a playbook is recommended for the user's founder category
  const isRecommendedForUser = (recommendedCategories: string[] | null) => {
    if (!founderCategory || !recommendedCategories || recommendedCategories.length === 0) {
      return false;
    }
    return recommendedCategories.includes(founderCategory);
  };

  // Get playbooks based on selected step
  // Only show playbooks that are recommended for the user's founder category ("For You")
  const stepMasterPlaybooks = selectedStep ? masterPlaybooks.filter(p => {
    const matchesSearch = searchQuery === "" || p.title.toLowerCase().includes(searchQuery.toLowerCase());

    // Only show playbooks recommended for this user's category
    const isForYou = isRecommendedForUser(p.recommended_categories);
    if (!isForYou) return false;
    if (selectedStep === "founder-strategy") {
      // For Founder Strategy, show all "For You" playbooks
      return matchesSearch;
    } else {
      // For regular blueprint steps, show "For You" playbooks assigned to that step
      return p.default_blueprint_step === selectedStep && matchesSearch;
    }
  }) : [];

  // Define step circle background colors based on index
  const getStepCircleClass = (index: number, isSelected: boolean) => {
    if (isSelected) return "ring-4 ring-primary/30";
    if (index === 0) return "step-circle-active";
    if (index === 1) return "step-circle-default";
    if (index >= 4) return "step-circle-purple";
    return "step-circle-default";
  };

  // Get step label from blueprint step id
  const getStepLabelFromId = (stepId: string | null) => {
    if (!stepId) return "Founder Strategy";
    const step = blueprintSteps.find(s => s.id === stepId);
    if (!step) return "Founder Strategy";
    const index = step.step_number;
    return stepLabels[index] || step.title;
  };

  // Get step pill color from blueprint step id
  const getStepPillColorFromId = (stepId: string | null) => {
    if (!stepId) return stepPillColors[0];
    const step = blueprintSteps.find(s => s.id === stepId);
    if (!step) return stepPillColors[0];
    return stepPillColors[step.step_number] || stepPillColors[0];
  };

  // Get all assigned playbooks for roadmap view (sorted by category-specific order)
  const assignedPlaybooks = userPlaybooks.filter(up => {
    const matchesSearch = searchQuery === "" || up.playbook?.title.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  }).sort((a, b) => {
    // Use category-specific order if available, otherwise fall back to suggested_build_order
    const orderA = categoryOrders.get(a.playbook_id) ?? a.playbook?.suggested_build_order ?? 999;
    const orderB = categoryOrders.get(b.playbook_id) ?? b.playbook?.suggested_build_order ?? 999;
    return orderA - orderB;
  });

  // Toggle switch component - checked = Blueprint view, unchecked = Roadmap view
  const viewToggle = <div className="gap-3 items-center justify-start flex flex-row">
      <span className={cn("text-sm font-medium transition-colors", "text-muted-foreground")}>
        {isRoadmapView ? "Roadmap View" : "Blueprint View"}
      </span>
      <Switch checked={!isRoadmapView} onCheckedChange={(checked) => setIsRoadmapView(!checked)} className="data-[state=checked]:bg-primary" />
    </div>;
  return <div className="p-4 lg:p-6 min-h-screen" style={{
    backgroundColor: '#EBECF1'
  }}>
      {/* Header */}
      <PageHeader 
        title={isRoadmapView ? "Founder Roadmap" : "Doing Blueprint"}
        subtitle={
          isRoadmapView ? (
            <>
              Welcome to your personalized Roadmap. These are the exact steps you and your Doer will follow to build your Doing Playbooks. To see where these fall in the Doing Blueprint, use the{" "}
              <button onClick={() => setIsRoadmapView(false)} className="text-primary underline hover:no-underline">
                Blueprint view
              </button>
            </>
          ) : (
            <>
              These are the 7 steps that every business needs to be both profitable and lifestyle friendly. This view shows which Doing Playbooks support each stage of the customer journey. Click on the Blueprint pillar, to show the associated playbooks.
              <br />
              <span className="font-medium">Please note:</span> This is not the order that Doing Playbooks will be completed. For a step-by-step, use the{" "}
              <button onClick={() => setIsRoadmapView(true)} className="text-primary underline hover:no-underline">
                Roadmap view
              </button>.
            </>
          )
        }
        search={{
          value: searchQuery,
          onChange: setSearchQuery,
          placeholder: "Search Playbooks"
        }}
        topActions={
          <>
            <Button size="icon" variant="ghost" className="rounded-full h-9 w-9 bg-[#F4F5FB] text-muted-foreground hover:bg-[#E9EBF5]">
              <Bell className="w-4 h-4" />
            </Button>
            <Button size="icon" variant="ghost" className="rounded-full h-9 w-9 bg-[#F4F5FB] text-muted-foreground hover:bg-[#E9EBF5]">
              <MoreVertical className="w-4 h-4" />
            </Button>
          </>
        }
        bottomActions={viewToggle}
        className="mb-6"
      />

      {/* Roadmap View */}
      {isRoadmapView && <div className="space-y-6">
          {loading ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-64" />)}
            </div> : assignedPlaybooks.length > 0 ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {assignedPlaybooks.map((userPlaybook, index) => {
          const playbook = userPlaybook.playbook;
          if (!playbook) return null;
          const statusInfo = statusConfig[userPlaybook.status];
          const StatusIcon = statusInfo?.icon;
          const stepLabel = getStepLabelFromId(playbook.default_blueprint_step);
          const stepColor = getStepPillColorFromId(playbook.default_blueprint_step);
          return <Card key={userPlaybook.id} className="group cursor-pointer transition-all hover:shadow-lg border-0 overflow-hidden" style={{
            backgroundColor: 'rgba(255, 255, 255, 0.95)'
          }} onClick={() => {
            const fullPlaybook: FullUserPlaybook = {
              id: userPlaybook.id,
              user_id: user?.id || "",
              playbook_id: userPlaybook.playbook_id,
              status: userPlaybook.status as FullUserPlaybook["status"],
              brief_content: (userPlaybook as any).brief_content || null,
              output_link: (userPlaybook as any).output_link || null,
              founder_rating: (userPlaybook as any).founder_rating || null,
              founder_feedback: (userPlaybook as any).founder_feedback || null,
              assigned_doer: (userPlaybook as any).assigned_doer || null,
              created_at: (userPlaybook as any).created_at || "",
              updated_at: (userPlaybook as any).updated_at || "",
              playbook: {
                id: playbook.id,
                title: playbook.title,
                description: playbook.description,
                video_url: null,
                default_blueprint_step: playbook.default_blueprint_step,
                is_recommended_for: [],
                created_at: "",
                updated_at: ""
              }
            };
            setSelectedPlaybook(fullPlaybook);
            setModalOpen(true);
          }}>
                    <CardContent className="p-5">
                      {/* Header Row: Number + Badge + Menu */}
                      <div className="flex items-start justify-between mb-1">
                        <div className="flex items-center gap-3">
                          <span className="text-4xl font-bold text-black leading-none">
                            {index + 1}
                          </span>
                          <Badge className="text-xs font-medium border-0" style={{
                    backgroundColor: stepColor
                  }}>
                            {stepLabel}
                          </Badge>
                        </div>
                        <Button size="icon" variant="ghost" className="h-6 w-6 -mr-2 -mt-1" onClick={e => e.stopPropagation()}>
                          <MoreVertical className="w-4 h-4 text-muted-foreground" />
                        </Button>
                      </div>

                      {/* Title */}
                      <h3 className="font-semibold text-foreground text-base leading-tight mb-4 pl-12">
                        {playbook.title}
                      </h3>

                      {/* Thumbnail */}
                      <div className="relative rounded-lg overflow-hidden bg-muted w-full mb-4" style={{
                aspectRatio: '16 / 10'
              }}>
                        <img src={getPlaybookImage(playbook.title) || ""} alt={playbook.title} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                      </div>

                      {/* Action Button */}
                      <Button className="w-full bg-accent hover:bg-accent/90 text-black font-medium" onClick={e => {
                e.stopPropagation();
                const fullPlaybook: FullUserPlaybook = {
                  id: userPlaybook.id,
                  user_id: user?.id || "",
                  playbook_id: userPlaybook.playbook_id,
                  status: userPlaybook.status as FullUserPlaybook["status"],
                  brief_content: (userPlaybook as any).brief_content || null,
                  output_link: (userPlaybook as any).output_link || null,
                  founder_rating: (userPlaybook as any).founder_rating || null,
                  founder_feedback: (userPlaybook as any).founder_feedback || null,
                  assigned_doer: (userPlaybook as any).assigned_doer || null,
                  created_at: (userPlaybook as any).created_at || "",
                  updated_at: (userPlaybook as any).updated_at || "",
                  playbook: {
                    id: playbook.id,
                    title: playbook.title,
                    description: playbook.description,
                    video_url: null,
                    default_blueprint_step: playbook.default_blueprint_step,
                    is_recommended_for: [],
                    created_at: "",
                    updated_at: ""
                  }
                };
                setSelectedPlaybook(fullPlaybook);
                setModalOpen(true);
              }}>
                        {userPlaybook.status === 'to_be_briefed' ? 'Complete Brief →' : userPlaybook.status === 'briefed_underway' ? 'View Progress →' : userPlaybook.status === 'completed' ? 'View Completed →' : 'View Details →'}
                      </Button>
                    </CardContent>
                  </Card>;
        })}
            </div> : <Card className="border-0 shadow-sm" style={{
        backgroundColor: 'rgba(255, 255, 255, 0.85)'
      }}>
              <CardContent className="p-12 text-center">
                <div className="max-w-md mx-auto space-y-4">
                  <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto">
                    <BookOpen className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-semibold">No Playbooks Assigned Yet</h3>
                  <p className="text-muted-foreground">
                    Visit the Blueprint view to explore and add playbooks to your roadmap, or go to Doing Playbooks to get started.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                    <Button variant="outline" onClick={() => setIsRoadmapView(false)}>
                      Explore Blueprint
                    </Button>
                    <Button className="bg-accent hover:bg-accent/90 text-black" onClick={() => window.location.href = '/dashboard'}>
                      Go To Doing Playbooks
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>}
        </div>}

      {/* Blueprint View */}
      {!isRoadmapView && <>
          {/* Blueprint Steps Card */}
          <Card className="shadow-sm border-0" style={{
        backgroundColor: 'rgba(255, 255, 255, 0.85)'
      }}>
            <CardContent className="p-4 sm:p-6 lg:p-10 @container">
              {/* Steps Grid - Pills and Icons aligned */}
              {loading ? <div className="flex justify-between gap-4 overflow-x-auto pb-4">
                  {[...Array(8)].map((_, i) => <Skeleton key={i} className="w-24 h-32 shrink-0" />)}
                </div> : <div className="grid gap-2 sm:gap-3 pb-4" style={{
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 120px), 1fr))'
          }}>
                  {allDisplaySteps.map((step, index) => {
              const stepImage = stepImages[index];
              const isFounderStrategy = step.id === "founder-strategy";

              // For Founder Strategy, calculate progress based on all recommended playbooks
              // For regular steps, use the existing progress calculation
              const progress = isFounderStrategy ? (() => {
                const recommendedPlaybooks = userPlaybooks.filter(up => isRecommendedForUser(up.playbook?.recommended_categories ?? null));
                const completed = recommendedPlaybooks.filter(p => p.status === "completed").length;
                const total = recommendedPlaybooks.length;
                return {
                  percentage: total > 0 ? Math.round(completed / total * 100) : 0
                };
              })() : stepProgress.get(step.id);
              const percentage = progress?.percentage || 0;
              const isSelected = selectedStep === step.id;
              return <button key={step.id} onClick={() => setSelectedStep(isSelected ? null : step.id)} className="flex flex-col items-center group transition-all duration-200">
                        {/* Step Pill Label */}
                        <div className={cn("rounded-full font-medium transition-all mb-2 sm:mb-3 text-center whitespace-nowrap px-3 py-1.5 text-[11px] sm:text-xs", isSelected ? "bg-primary text-primary-foreground" : "text-foreground")} style={{
                  backgroundColor: !isSelected ? stepPillColors[index] : undefined
                }}>
                          {stepLabels[index] || step.title}
                        </div>

                        {/* Step Icon Circle */}
                        <div className={cn("relative rounded-full overflow-hidden transition-all duration-200 flex items-center justify-center w-[90px] h-[90px] bg-background", getStepCircleClass(index, isSelected))}>
                          <img src={stepImage} alt={stepLabels[index] || step.title} className={cn("object-cover", isFounderStrategy ? "w-[60%] h-[60%] object-contain" : "w-full h-full")} />
                        </div>

                        {/* Progress Bar */}
                        <div className="w-[90px] mt-1.5">
                          <p className="text-[11px] text-black leading-none text-right">
                            {percentage}%
                          </p>
                          <div className="h-[7px] rounded-[17.73px] shadow-pill bg-mutedGradient overflow-hidden">
                            {percentage > 0 && <div className="h-full rounded-[17.73px] transition-all duration-500 bg-accent" style={{
                      width: `${Math.max(percentage, 0)}%`
                    }} />}
                          </div>
                        </div>
                      </button>;
            })}
                </div>}
            </CardContent>
          </Card>

          {/* Selected Step Playbooks - Show ALL master playbooks for this step */}
          {selectedStep && <Card className="mt-6 animate-slide-up border-0 shadow-sm" style={{
        backgroundColor: 'rgba(255, 255, 255, 0.85)'
      }}>
              <CardContent className="p-6">
                {(() => {
            const index = allDisplaySteps.findIndex(s => s.id === selectedStep);
            const isFounderStrategy = selectedStep === "founder-strategy";
            return <div>
                      {/* Step Title Pill */}
                      <div className="inline-block rounded-full px-4 py-1.5 text-sm font-medium mb-6" style={{
                backgroundColor: stepPillColors[index] || "#E5E5E5"
              }}>
                        {stepLabels[index] || "Founder Strategy"}
                      </div>

                      {/* Founder category context for Founder Strategy */}
                      {isFounderStrategy && founderCategory && <p className="text-sm text-muted-foreground mb-4">
                          Showing playbooks recommended for your founder category: <span className="font-semibold text-foreground">{founderCategory}</span>
                        </p>}

                      {/* Playbooks Grid - Show ALL master playbooks for this step */}
                      {stepMasterPlaybooks.length > 0 ? <div className="grid gap-6 mb-6" style={{
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 360px))',
                justifyContent: 'start'
              }}>
                          {stepMasterPlaybooks.map(playbook => {
                  // Check if user has this playbook and get its status
                  const userPlaybook = userPlaybooks.find(up => up.playbook_id === playbook.id);
                  const hasPlaybook = !!userPlaybook;
                  const playbookStatus = userPlaybook?.status;
                  const statusInfo = playbookStatus ? statusConfig[playbookStatus] : null;
                  const StatusIcon = statusInfo?.icon;
                  return <div key={playbook.id} className="group p-4 rounded-xl cursor-pointer transition-all hover:shadow-lg" style={{
                    aspectRatio: '297 / 199',
                    boxShadow: '48px 27px 74px 0px #0815341F',
                    backgroundColor: '#FFFFFFD9'
                  }} onClick={() => {
                    if (hasPlaybook && userPlaybook) {
                      const fullPlaybook: FullUserPlaybook = {
                        id: userPlaybook.id,
                        user_id: user?.id || "",
                        playbook_id: userPlaybook.playbook_id,
                        status: userPlaybook.status as FullUserPlaybook["status"],
                        brief_content: (userPlaybook as any).brief_content || null,
                        output_link: (userPlaybook as any).output_link || null,
                        founder_rating: (userPlaybook as any).founder_rating || null,
                        founder_feedback: (userPlaybook as any).founder_feedback || null,
                        assigned_doer: (userPlaybook as any).assigned_doer || null,
                        created_at: (userPlaybook as any).created_at || "",
                        updated_at: (userPlaybook as any).updated_at || "",
                        playbook: {
                          id: playbook.id,
                          title: playbook.title,
                          description: playbook.description,
                          video_url: null,
                          default_blueprint_step: playbook.default_blueprint_step,
                          is_recommended_for: [],
                          created_at: "",
                          updated_at: ""
                        }
                      };
                      setSelectedPlaybook(fullPlaybook);
                      setModalOpen(true);
                    } else {
                      // Add the playbook first if not added
                      addPlaybookToUser(playbook.id);
                    }
                  }}>
                                {/* Title with badges */}
                                <div className="flex items-start justify-between gap-2 mb-2">
                                  <h4 className="font-semibold text-foreground text-sm line-clamp-2">
                                    {playbook.title}
                                  </h4>
                                  <div className="flex flex-col gap-1 shrink-0 items-end">
                                    {isRecommendedForUser(playbook.recommended_categories) && <Badge className="bg-accent/20 text-accent-foreground text-[10px] px-1.5 py-0.5">
                                        <Star className="w-3 h-3 mr-1 fill-current" />
                                        For You
                                      </Badge>}
                                  </div>
                                </div>

                                {/* Status Badge */}
                                {hasPlaybook && statusInfo && StatusIcon && <div className="mb-2">
                                    <Badge variant="outline" className={cn('text-[10px] px-2 py-0.5', statusInfo.color)}>
                                      <StatusIcon className="w-3 h-3 mr-1" />
                                      {statusInfo.label}
                                    </Badge>
                                  </div>}

                                {/* Not Added indicator */}
                                {!hasPlaybook && <div className="mb-2">
                                    <Badge variant="outline" className="text-[10px] px-2 py-0.5 bg-muted/50 text-muted-foreground border-muted">
                                      <Plus className="w-3 h-3 mr-1" />
                                      Click to Add
                                    </Badge>
                                  </div>}

                                {/* Thumbnail */}
                                <div className="relative rounded-lg overflow-hidden bg-muted w-full" style={{
                      aspectRatio: '265 / 127'
                    }}>
                                  <img src={getPlaybookImage(playbook.title) || ""} alt={playbook.title} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                                </div>

                                {/* Action hint for added playbooks */}
                                {hasPlaybook && playbookStatus === 'to_be_briefed' && <div className="mt-2 text-center">
                                    <span className="text-[10px] text-primary font-medium">Click to Fill Brief</span>
                                  </div>}
                              </div>;
                })}
                        </div> : <div className="text-center py-8 mb-6">
                          {selectedStep === "founder-strategy" && !founderCategory ? <div className="space-y-4">
                              <p className="text-muted-foreground">
                                Complete your Business Brief to see playbooks recommended for your founder category.
                              </p>
                              <Button variant="outline" onClick={() => window.location.href = '/business-brief'}>
                                Complete Business Brief
                              </Button>
                            </div> : <p className="text-muted-foreground">
                              No playbooks available for this step.
                            </p>}
                        </div>}

                      {/* Go To Playbooks Button */}
                      <div className="flex justify-center">
                        <Button className="bg-accent hover:bg-accent/90 text-black font-medium px-6" onClick={() => window.location.href = '/dashboard'}>
                          Go To Doing Playbooks →
                        </Button>
                      </div>
                    </div>;
          })()}
              </CardContent>
            </Card>}
        </>}

      {/* Playbook Modal for Brief */}
      {selectedPlaybook && <PlaybookModal userPlaybook={selectedPlaybook} userRole="founder" open={modalOpen} onOpenChange={open => {
      setModalOpen(open);
      if (!open) setSelectedPlaybook(null);
    }} onUpdate={() => {
      fetchData();
    }} />}
    </div>;
}