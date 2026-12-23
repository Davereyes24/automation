import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, FileText, MessageSquare, Settings, LogOut, BookOpen, Users, Menu, X, Layers, Shield, ClipboardList, Search, Bell, Grid3X3, FolderOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { NotificationBell } from './NotificationBell';
import logoBlueGreen from '@/assets/brand/example-tick-blue-green.png';
type ActiveSection = 'main' | 'management' | null;
export function AppSidebar() {
  const location = useLocation();
  const {
    profile,
    signOut
  } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedSection, setExpandedSection] = useState<ActiveSection>('main');
  const isActive = (path: string) => location.pathname === path;
  const navLinkClasses = (path: string) => cn('flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-medium group', isActive(path) ? 'sidebar-item-active' : 'text-foreground/80 hover:bg-muted');
  const NavItemContent = ({
    icon: Icon,
    label,
    subtitle
  }: {
    icon: React.ElementType;
    label: string;
    subtitle?: string;
  }) => <>
      <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4 text-accent-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <span className="block">{label}</span>
        {subtitle}
      </div>
      <svg className="w-4 h-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
      </svg>
    </>;
  const iconRailItems = [{
    id: 'main',
    icon: Grid3X3,
    label: 'Main Menu'
  }, {
    id: 'notifications',
    icon: Bell,
    label: 'Notifications'
  }, {
    id: 'management',
    icon: Settings,
    label: 'Management'
  }];
  const handleIconClick = (id: string) => {
    if (id === 'main' || id === 'management') {
      setExpandedSection(expandedSection === id ? null : id as ActiveSection);
    }
  };
  const expandedPanel = <div className="flex-1 flex flex-col bg-background border-r border-border">
      {/* Header */}
      <div className="px-4 py-6 border-b border-border">
        <div className="flex items-center gap-2">
          <img src={logoBlueGreen} alt="Example Co" className="h-7 w-7" />
          <span className="text-xl font-medium text-primary">Example Co</span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {expandedSection === 'main' && <>
            <NavLink to="/dashboard" className={navLinkClasses('/dashboard')} onClick={() => setMobileOpen(false)}>
              <NavItemContent icon={BookOpen} label="Doing Playbooks" />
            </NavLink>

            {profile?.role !== 'doing_team' && <>
                <NavLink to="/doing-blueprint" className={navLinkClasses('/doing-blueprint')} onClick={() => setMobileOpen(false)}>
                  <NavItemContent icon={Layers} label="Roadmap + Blueprint" />
                </NavLink>

                <NavLink to="/teams" className={navLinkClasses('/teams')} onClick={() => setMobileOpen(false)}>
                  <NavItemContent icon={Users} label="Doing Teams" />
                </NavLink>
              </>}

            {(profile?.role === 'doer' || profile?.role === 'admin') && <NavLink to="/my-assignments" className={navLinkClasses('/my-assignments')} onClick={() => setMobileOpen(false)}>
                <NavItemContent icon={ClipboardList} label="My Assignments" subtitle="Playbooks" />
              </NavLink>}

            {(profile?.role === 'doing_team' || profile?.role === 'admin') && <NavLink to="/my-team-projects" className={navLinkClasses('/my-team-projects')} onClick={() => setMobileOpen(false)}>
                <NavItemContent icon={FolderOpen} label="My Team Projects" subtitle="Team requests" />
              </NavLink>}

            <NavLink to="/messages" className={navLinkClasses('/messages')} onClick={() => setMobileOpen(false)}>
              <NavItemContent icon={MessageSquare} label="Messages" />
            </NavLink>

            {profile?.role !== 'doing_team' && <NavLink to="/business-brief" className={navLinkClasses('/business-brief')} onClick={() => setMobileOpen(false)}>
                <NavItemContent icon={FileText} label="Business Brief" />
              </NavLink>}
          </>}

        {expandedSection === 'management' && <>
            {profile?.role === 'admin' && <NavLink to="/admin" className={navLinkClasses('/admin')} onClick={() => setMobileOpen(false)}>
                <NavItemContent icon={Shield} label="Admin Panel" subtitle="Manage users" />
              </NavLink>}
            <NavLink to="/settings" className={navLinkClasses('/settings')} onClick={() => setMobileOpen(false)}>
              <NavItemContent icon={Settings} label="Settings" subtitle="Preferences" />
            </NavLink>
          </>}
      </nav>
    </div>;
  const iconRail = <div className="w-16 h-full bg-background border-r border-border flex flex-col items-center py-4">
      {/* Logo icon */}
      <div className="mb-6">
        <img src={logoBlueGreen} alt="Example Co" className="h-8 w-8" />
      </div>

      {/* Icon buttons */}
      <div className="flex-1 flex flex-col items-center gap-2">
        {iconRailItems.map(item => <button key={item.id} onClick={() => handleIconClick(item.id)} className={cn('w-11 h-11 rounded-full flex items-center justify-center transition-all duration-200', expandedSection === item.id ? 'bg-gradient-to-br from-primary/20 to-primary/10 text-primary ring-2 ring-primary/30' : 'text-muted-foreground hover:bg-muted hover:text-foreground')} title={item.label}>
            <item.icon className="w-5 h-5" />
          </button>)}
      </div>

      {/* Bottom icons */}
      <div className="mt-auto flex flex-col items-center gap-3">
        <button className="w-11 h-11 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors" title="Search">
          <Search className="w-5 h-5" />
        </button>
        
        {/* Logout button */}
        <button onClick={signOut} className="w-11 h-11 rounded-full flex items-center justify-center text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors" title="Logout">
          <LogOut className="w-5 h-5" />
        </button>
        
        {/* User avatar */}
        <div className="w-10 h-10 rounded-full bg-muted overflow-hidden">
          {profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-sm font-semibold text-muted-foreground">
              {profile?.full_name?.charAt(0) || profile?.email?.charAt(0) || '?'}
            </div>}
        </div>
      </div>
    </div>;
  return <>
      {/* Mobile menu button */}
      <button onClick={() => setMobileOpen(!mobileOpen)} className="fixed top-4 left-4 z-50 p-2 rounded-lg bg-primary text-primary-foreground shadow-lg lg:hidden">
        {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {/* Mobile overlay */}
      {mobileOpen && <div className="fixed inset-0 bg-foreground/50 z-40 lg:hidden" onClick={() => setMobileOpen(false)} />}

      {/* Sidebar container */}
      <aside className={cn('fixed lg:sticky top-0 left-0 z-40 h-screen flex transition-transform duration-300', mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0')}>
        {/* Icon rail */}
        {iconRail}
        
        {/* Expanded panel */}
        {expandedSection && <div className="w-56 h-full animate-fade-in">
            {expandedPanel}
          </div>}
      </aside>
    </>;
}