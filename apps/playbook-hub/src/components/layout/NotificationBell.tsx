import { useState, useEffect } from 'react';
import { Bell, FileText, ExternalLink, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';

interface UnreadAssignment {
  id: string;
  status: string;
  updated_at: string | null;
  playbook: {
    title: string;
  } | null;
  founder: {
    full_name: string | null;
    email: string;
  } | null;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  created_at: string;
}

export function NotificationBell() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadAssignments, setUnreadAssignments] = useState<UnreadAssignment[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);

  const isDoerRole = profile?.role === 'doer' || profile?.role === 'doing_team' || profile?.role === 'admin';
  const isFounder = profile?.role === 'founder';

  // Fetch notifications for founders
  useEffect(() => {
    if (!user) return;

    const fetchNotifications = async () => {
      const { data, error, count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact' })
        .eq('user_id', user.id)
        .eq('read', false)
        .order('created_at', { ascending: false })
        .limit(5);

      if (!error) {
        setNotifications((data as Notification[]) || []);
        // Add to unread count for founders
        if (isFounder) {
          setUnreadCount(count || 0);
        }
      }
    };

    fetchNotifications();

    // Subscribe to realtime updates for notifications
    const channel = supabase
      .channel('notifications-bell')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          fetchNotifications();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, isFounder]);

  // Fetch assignments for doers
  useEffect(() => {
    if (!user || !isDoerRole) return;

    const fetchUnreadAssignments = async () => {
      const { data, error, count } = await supabase
        .from('user_playbooks')
        .select(`
          id,
          status,
          updated_at,
          playbook:master_playbooks(title),
          founder:profiles!user_playbooks_user_id_fkey(full_name, email)
        `, { count: 'exact' })
        .eq('assigned_doer', user.id)
        .in('status', ['briefed_underway', 'awaiting_brief'])
        .is('doer_viewed_at', null)
        .order('updated_at', { ascending: false })
        .limit(5);

      if (!error) {
        setUnreadAssignments((data as unknown as UnreadAssignment[]) || []);
        // Combine with notification count for doers
        const notifCount = notifications.filter(n => !n.read).length;
        setUnreadCount((count || 0) + notifCount);
      }
    };

    fetchUnreadAssignments();

    // Subscribe to realtime updates
    const channel = supabase
      .channel('notification-bell-assignments')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_playbooks',
          filter: `assigned_doer=eq.${user.id}`,
        },
        () => {
          fetchUnreadAssignments();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, isDoerRole, notifications.length]);

  const handleViewAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    setOpen(false);
    navigate('/my-assignments');
  };

  const handleAssignmentClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setOpen(false);
    navigate('/my-assignments');
  };

  const handleNotificationClick = async (notification: Notification) => {
    // Mark as read
    await supabase
      .from('notifications')
      .update({ read: true })
      .eq('id', notification.id);

    setNotifications(prev => prev.filter(n => n.id !== notification.id));
    setUnreadCount(prev => Math.max(0, prev - 1));

    // Open link if available
    if (notification.link) {
      window.open(notification.link, '_blank');
    }
    setOpen(false);
  };

  const formatTimeAgo = (dateString: string | null) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  };

  // Show for all authenticated users now
  if (!user) return null;

  const hasContent = unreadAssignments.length > 0 || notifications.length > 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild onClick={(e) => e.stopPropagation()}>
        <button className="relative p-1 rounded hover:bg-sidebar-accent/50 transition-colors">
          <Bell className="w-5 h-5 text-sidebar-muted" />
          {unreadCount > 0 && (
            <span
              className={cn(
                'absolute -top-0.5 -right-0.5 flex items-center justify-center',
                'min-w-[16px] h-[16px] px-1 text-[10px] font-bold',
                'bg-destructive text-destructive-foreground rounded-full'
              )}
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent 
        className="w-80 p-0 bg-popover border border-border shadow-lg z-50" 
        align="end"
        side="right"
        sideOffset={8}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-border">
          <h4 className="font-semibold text-sm text-foreground">Notifications</h4>
          <p className="text-xs text-muted-foreground">
            {unreadCount > 0 ? `${unreadCount} unread` : 'No new notifications'}
          </p>
        </div>
        
        <ScrollArea className="max-h-72">
          {hasContent ? (
            <div className="divide-y divide-border">
              {/* Project completion notifications */}
              {notifications.map((notification) => (
                <button
                  key={notification.id}
                  onClick={() => handleNotificationClick(notification)}
                  className="w-full px-4 py-3 text-left hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-accent" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {notification.title}
                      </p>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {notification.message}
                      </p>
                      {notification.link && (
                        <p className="text-xs text-primary mt-1 flex items-center gap-1">
                          <ExternalLink className="w-3 h-3" />
                          View deliverable
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {formatTimeAgo(notification.created_at)}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
              
              {/* Assignment notifications for doers */}
              {unreadAssignments.map((assignment) => (
                <button
                  key={assignment.id}
                  onClick={handleAssignmentClick}
                  className="w-full px-4 py-3 text-left hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <FileText className="w-4 h-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {assignment.playbook?.title || 'Untitled Playbook'}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        From: {assignment.founder?.full_name || assignment.founder?.email || 'Unknown'}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {formatTimeAgo(assignment.updated_at)}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="px-4 py-8 text-center">
              <Bell className="w-8 h-8 text-muted-foreground/50 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No new notifications</p>
            </div>
          )}
        </ScrollArea>

        {isDoerRole && unreadAssignments.length > 0 && (
          <div className="px-4 py-3 border-t border-border">
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full" 
              onClick={handleViewAll}
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              View all assignments
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
