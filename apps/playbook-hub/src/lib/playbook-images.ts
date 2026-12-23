// Playbook thumbnail images
import marketMessageImg from '@/assets/playbooks/market-message.jpg';
import digitalMarketingImg from '@/assets/playbooks/digital-marketing.jpg';
import salesPageImg from '@/assets/playbooks/sales-page.jpg';
import propertyFunnelImg from '@/assets/playbooks/property-funnel.jpg';
import linkedinImg from '@/assets/playbooks/linkedin.jpg';
import linkedinCompanyImg from '@/assets/playbooks/linkedin-company.jpg';
import socialSchedulingImg from '@/assets/playbooks/social-scheduling.jpg';
import facebookPostsImg from '@/assets/playbooks/facebook-posts.jpg';
import facebookModerationImg from '@/assets/playbooks/facebook-moderation.jpg';
import facebookSetupImg from '@/assets/playbooks/facebook-setup.jpg';
import websitePlatformsImg from '@/assets/playbooks/website-platforms.jpg';
import websiteMaintenanceImg from '@/assets/playbooks/website-maintenance.jpg';
import competitorAnalysisImg from '@/assets/playbooks/competitor-analysis.jpg';
import blogImg from '@/assets/playbooks/blog.jpg';
import facebookGroupSetupImg from '@/assets/playbooks/facebook-group-setup.jpg';
import facebookGroupLeadsImg from '@/assets/playbooks/facebook-group-leads.jpg';
import facebookAdminImg from '@/assets/playbooks/facebook-admin.jpg';
import emailAutomationImg from '@/assets/playbooks/email-automation.jpg';
import socialAnalyticsImg from '@/assets/playbooks/social-analytics.jpg';
import seoResearchImg from '@/assets/playbooks/seo-research.jpg';
import googleAnalyticsImg from '@/assets/playbooks/google-analytics.jpg';
import googleAnalyticsReportImg from '@/assets/playbooks/google-analytics-report.jpg';
import metaAdsImg from '@/assets/playbooks/meta-ads.jpg';
import captureLeadsImg from '@/assets/playbooks/capture-leads.jpg';
import thankYouFunnelImg from '@/assets/playbooks/thank-you-funnel.jpg';
import appointmentFunnelImg from '@/assets/playbooks/appointment-funnel.jpg';

// Get playbook image based on title
export const getPlaybookImage = (title: string): string | null => {
  const titleLower = title.toLowerCase();
  
  // Market Message / Offer related
  if (titleLower.includes('market message') || titleLower.includes('marketing message')) return marketMessageImg;
  if (titleLower.includes('offer') || titleLower.includes('value proposition')) return marketMessageImg;
  
  // Funnels
  if (titleLower.includes('appointment funnel')) return appointmentFunnelImg;
  if (titleLower.includes('application funnel')) return appointmentFunnelImg;
  if (titleLower.includes('high-ticket') && titleLower.includes('funnel')) return propertyFunnelImg;
  if (titleLower.includes('lead magnet') && titleLower.includes('funnel')) return thankYouFunnelImg;
  if (titleLower.includes('funnel')) return propertyFunnelImg;
  
  // Email & Automation
  if (titleLower.includes('email') && (titleLower.includes('nurture') || titleLower.includes('automation'))) return emailAutomationImg;
  if (titleLower.includes('email')) return emailAutomationImg;
  if (titleLower.includes('onboarding')) return emailAutomationImg;
  
  // Social Media - Facebook
  if (titleLower.includes('facebook group') && titleLower.includes('set')) return facebookGroupSetupImg;
  if (titleLower.includes('facebook group') && titleLower.includes('lead')) return facebookGroupLeadsImg;
  if (titleLower.includes('facebook group') && titleLower.includes('moderat')) return facebookModerationImg;
  if (titleLower.includes('facebook')) return facebookPostsImg;
  if (titleLower.includes('community group')) return facebookGroupSetupImg;
  
  // Social Media - LinkedIn
  if (titleLower.includes('linkedin')) return linkedinImg;
  
  // Social Media - General
  if (titleLower.includes('social media') && titleLower.includes('schedule')) return socialSchedulingImg;
  if (titleLower.includes('social media')) return socialSchedulingImg;
  if (titleLower.includes('schedule') && titleLower.includes('post')) return socialSchedulingImg;
  
  // Ads
  if (titleLower.includes('meta ads') || titleLower.includes('facebook ads')) return metaAdsImg;
  if (titleLower.includes('google ads')) return googleAnalyticsImg;
  if (titleLower.includes('ads')) return metaAdsImg;
  
  // Analytics & SEO
  if (titleLower.includes('google analytics') || titleLower.includes('analytics')) return googleAnalyticsReportImg;
  if (titleLower.includes('seo') || titleLower.includes('google maps')) return seoResearchImg;
  if (titleLower.includes('metrics')) return googleAnalyticsImg;
  
  // Content & Blog
  if (titleLower.includes('blog')) return blogImg;
  if (titleLower.includes('content')) return blogImg;
  
  // Competitor Research
  if (titleLower.includes('competitor') || titleLower.includes('research')) return competitorAnalysisImg;
  
  // Website
  if (titleLower.includes('website')) return websitePlatformsImg;
  if (titleLower.includes('maintenance')) return websiteMaintenanceImg;
  
  // Design & Branding
  if (titleLower.includes('brand') || titleLower.includes('identity')) return digitalMarketingImg;
  if (titleLower.includes('lead magnet')) return digitalMarketingImg;
  if (titleLower.includes('design') || titleLower.includes('slidepack') || titleLower.includes('guide')) return digitalMarketingImg;
  
  // Sales & Conversion
  if (titleLower.includes('sales') && titleLower.includes('script')) return salesPageImg;
  if (titleLower.includes('checkout') || titleLower.includes('cart')) return salesPageImg;
  if (titleLower.includes('convert') || titleLower.includes('buyer')) return captureLeadsImg;
  
  // Default fallback images based on general keywords
  if (titleLower.includes('course') || titleLower.includes('training')) return digitalMarketingImg;
  if (titleLower.includes('survey') || titleLower.includes('form')) return captureLeadsImg;
  if (titleLower.includes('sop') || titleLower.includes('process')) return competitorAnalysisImg;
  if (titleLower.includes('team') || titleLower.includes('hire')) return linkedinCompanyImg;
  if (titleLower.includes('gift') || titleLower.includes('client')) return emailAutomationImg;
  if (titleLower.includes('inbox') || titleLower.includes('helpdesk')) return emailAutomationImg;
  if (titleLower.includes('inventory')) return competitorAnalysisImg;
  
  return digitalMarketingImg; // Default fallback
};

// Get badge color based on blueprint step
export const getBlueprintBadgeStyle = (stepTitle: string): string => {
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
