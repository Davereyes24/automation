import { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { Edit2, Save, Loader2, FileText, ExternalLink, Bell, MoreVertical, Plus, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { PageHeader } from '@/components/layout/PageHeader';

interface BusinessBriefData {
  companyName?: string;
  industry?: string;
  targetAudience?: string;
  mainProducts?: string;
  uniqueValue?: string;
  goals?: string;
  challenges?: string;
}

interface FounderProfile {
  id: string;
  full_name: string | null;
  email: string;
  business_brief: BusinessBriefData | null;
}

export default function BusinessBrief() {
  const { user, profile, updateProfile, loading } = useAuth();
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [founderProfile, setFounderProfile] = useState<FounderProfile | null>(null);
  const [loadingFounder, setLoadingFounder] = useState(false);

  const isDoer = profile?.role === 'doer';
  const isFounder = profile?.role === 'founder';

  // For doers, fetch the founder's business brief
  useEffect(() => {
    const fetchFounderBrief = async () => {
      if (!isDoer || !user) return;

      setLoadingFounder(true);
      try {
        // Find founders assigned to this doer
        const { data: founders, error } = await supabase
          .from('profiles')
          .select('id, full_name, email, business_brief')
          .eq('assigned_doer', user.id)
          .eq('role', 'founder')
          .limit(1)
          .single();

        if (error && error.code !== 'PGRST116') throw error;
        
        if (founders) {
          setFounderProfile({
            ...founders,
            business_brief: founders.business_brief as BusinessBriefData | null
          });
        }
      } catch (error) {
        console.error('Error fetching founder brief:', error);
      } finally {
        setLoadingFounder(false);
      }
    };

    fetchFounderBrief();
  }, [isDoer, user]);

  // Use founder's brief for doers, own brief for founders
  const displayBriefData = isDoer 
    ? (founderProfile?.business_brief || {}) 
    : ((profile?.business_brief as BusinessBriefData) || {});
  
  const hasBrief = Object.keys(displayBriefData).length > 0;

  const [formData, setFormData] = useState<BusinessBriefData>((profile?.business_brief as BusinessBriefData) || {});

  if (loading || loadingFounder) {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await updateProfile({ business_brief: formData as unknown as import('@/integrations/supabase/types').Json });
      if (error) throw error;
      
      toast({ title: 'Business brief saved successfully!' });
      setIsEditing(false);
    } catch (error) {
      toast({ title: 'Error saving brief', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const updateField = (field: keyof BusinessBriefData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Show empty state if no brief exists
  if (!hasBrief && !isEditing) {
    // For doers with no assigned founder brief
    if (isDoer) {
      return (
        <div className="p-4 lg:p-6 max-w-4xl mx-auto">
          <PageHeader
            title="Business Brief"
            subtitle="View your assigned founder's business information"
            className="mb-6"
            fullBleed={false}
          />
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
                <User className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">
                No Founder Assigned
              </h3>
              <p className="text-muted-foreground text-center max-w-md">
                You don't have an assigned founder yet, or they haven't completed their business brief.
              </p>
            </CardContent>
          </Card>
        </div>
      );
    }

    // For founders to fill their brief
    return (
      <div className="p-4 lg:p-6 max-w-4xl mx-auto">
        <PageHeader
          title="Business Brief"
          subtitle="Tell us about your business to help us tailor playbooks for you"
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
          fullBleed={false}
        />

        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="w-16 h-16 rounded-2xl bg-accent/10 flex items-center justify-center mb-4">
              <FileText className="w-8 h-8 text-accent" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">
              Complete Your Business Brief
            </h3>
            <p className="text-muted-foreground text-center max-w-md mb-6">
              Help us understand your business better. This information will be used to recommend 
              the best playbooks for your specific needs.
            </p>
            <div className="flex gap-3">
              <Button variant="accent" onClick={() => setIsEditing(true)}>
                <Edit2 className="w-4 h-4 mr-2" />
                Fill Brief Now
              </Button>
              <Button variant="outline" asChild>
                <a href="https://typeform.com" target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Use Typeform
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Determine subtitle based on role
  const getSubtitle = () => {
    if (isDoer && founderProfile) {
      return `Viewing ${founderProfile.full_name || founderProfile.email}'s business profile`;
    }
    return isEditing ? 'Update your business information' : 'Your business profile';
  };

  return (
    <div className="p-4 lg:p-6 max-w-4xl mx-auto">
      <PageHeader
        title="Business Brief"
        subtitle={getSubtitle()}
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
        fullBleed={false}
      />
      {/* Only founders can edit - doers see read-only view */}
      {!isEditing && !isDoer && (
        <div className="flex justify-end mb-4">
          <Button variant="outline" onClick={() => setIsEditing(true)}>
            <Edit2 className="w-4 h-4 mr-2" />
            Edit Brief
          </Button>
        </div>
      )}

      {/* Show founder info badge for doers */}
      {isDoer && founderProfile && (
        <div className="mb-4">
          <Badge variant="secondary" className="text-sm py-1 px-3">
            <User className="w-3 h-3 mr-2" />
            {founderProfile.full_name || founderProfile.email}'s Business Brief
          </Badge>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Business Information</CardTitle>
          <CardDescription>
            This information helps us tailor recommendations to your needs
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {isEditing ? (
            <>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="companyName">Company Name</Label>
                  <Input
                    id="companyName"
                    value={formData.companyName || ''}
                    onChange={(e) => updateField('companyName', e.target.value)}
                    placeholder="Acme Inc."
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="industry">Industry</Label>
                  <Input
                    id="industry"
                    value={formData.industry || ''}
                    onChange={(e) => updateField('industry', e.target.value)}
                    placeholder="Technology, Healthcare, etc."
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="targetAudience">Target Audience</Label>
                <Textarea
                  id="targetAudience"
                  value={formData.targetAudience || ''}
                  onChange={(e) => updateField('targetAudience', e.target.value)}
                  placeholder="Describe your ideal customers..."
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="mainProducts">Main Products / Services</Label>
                <Textarea
                  id="mainProducts"
                  value={formData.mainProducts || ''}
                  onChange={(e) => updateField('mainProducts', e.target.value)}
                  placeholder="What do you offer?"
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="uniqueValue">Unique Value Proposition</Label>
                <Textarea
                  id="uniqueValue"
                  value={formData.uniqueValue || ''}
                  onChange={(e) => updateField('uniqueValue', e.target.value)}
                  placeholder="What makes you different from competitors?"
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="goals">Business Goals</Label>
                <Textarea
                  id="goals"
                  value={formData.goals || ''}
                  onChange={(e) => updateField('goals', e.target.value)}
                  placeholder="What are you trying to achieve?"
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="challenges">Current Challenges</Label>
                <Textarea
                  id="challenges"
                  value={formData.challenges || ''}
                  onChange={(e) => updateField('challenges', e.target.value)}
                  placeholder="What obstacles are you facing?"
                  rows={3}
                />
              </div>

              <div className="flex gap-3 pt-4">
                <Button variant="accent" onClick={handleSave} disabled={saving}>
                  {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  <Save className="w-4 h-4 mr-2" />
                  Save Brief
                </Button>
                <Button variant="outline" onClick={() => {
                  setFormData((profile?.business_brief as BusinessBriefData) || {});
                  setIsEditing(false);
                }}>
                  Cancel
                </Button>
              </div>
            </>
          ) : (
            <div className="space-y-6">
              {displayBriefData.companyName && (
                <div>
                  <Label className="text-muted-foreground text-xs uppercase tracking-wider">Company Name</Label>
                  <p className="text-foreground mt-1">{displayBriefData.companyName}</p>
                </div>
              )}
              {displayBriefData.industry && (
                <div>
                  <Label className="text-muted-foreground text-xs uppercase tracking-wider">Industry</Label>
                  <p className="text-foreground mt-1">{displayBriefData.industry}</p>
                </div>
              )}
              {displayBriefData.targetAudience && (
                <div>
                  <Label className="text-muted-foreground text-xs uppercase tracking-wider">Target Audience</Label>
                  <p className="text-foreground mt-1">{displayBriefData.targetAudience}</p>
                </div>
              )}
              {displayBriefData.mainProducts && (
                <div>
                  <Label className="text-muted-foreground text-xs uppercase tracking-wider">Main Products / Services</Label>
                  <p className="text-foreground mt-1">{displayBriefData.mainProducts}</p>
                </div>
              )}
              {displayBriefData.uniqueValue && (
                <div>
                  <Label className="text-muted-foreground text-xs uppercase tracking-wider">Unique Value Proposition</Label>
                  <p className="text-foreground mt-1">{displayBriefData.uniqueValue}</p>
                </div>
              )}
              {displayBriefData.goals && (
                <div>
                  <Label className="text-muted-foreground text-xs uppercase tracking-wider">Business Goals</Label>
                  <p className="text-foreground mt-1">{displayBriefData.goals}</p>
                </div>
              )}
              {displayBriefData.challenges && (
                <div>
                  <Label className="text-muted-foreground text-xs uppercase tracking-wider">Current Challenges</Label>
                  <p className="text-foreground mt-1">{displayBriefData.challenges}</p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
