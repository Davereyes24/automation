import { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { MessageSquare, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { DirectChat } from '@/components/messages/DirectChat';
import { PageHeader } from '@/components/layout/PageHeader';

interface Contact {
  id: string;
  full_name: string | null;
  email: string;
  role: string;
  unread_count?: number;
}

export default function Messages() {
  const { user, profile, loading: authLoading } = useAuth();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user && profile) {
      fetchContacts();
    }
  }, [user, profile]);

  useEffect(() => {
    if (!user) return;

    // Subscribe to new messages for unread count updates
    const channel = supabase
      .channel('direct-messages-updates')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'direct_messages',
        },
        (payload) => {
          const newMsg = payload.new as any;
          if (newMsg.recipient_id === user.id) {
            // Update unread count for the sender
            setContacts(prev => prev.map(c => 
              c.id === newMsg.sender_id 
                ? { ...c, unread_count: (c.unread_count || 0) + 1 }
                : c
            ));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const fetchContacts = async () => {
    if (!user || !profile) return;

    try {
      let contactsList: Contact[] = [];

      if (profile.role === 'founder') {
        // Founders see their assigned doer
        if (profile.assigned_doer) {
          const { data } = await supabase
            .from('profiles')
            .select('id, full_name, email, role')
            .eq('id', profile.assigned_doer)
            .single();
          
          if (data) {
            contactsList = [data as Contact];
          }
        }
      } else if (profile.role === 'doer') {
        // Doers see all founders assigned to them
        const { data } = await supabase
          .from('profiles')
          .select('id, full_name, email, role')
          .eq('assigned_doer', user.id)
          .eq('role', 'founder');
        
        if (data) {
          contactsList = data as Contact[];
        }
      } else if (profile.role === 'admin' || profile.role === 'doing_team') {
        // Admins can see all founders and doers
        const { data } = await supabase
          .from('profiles')
          .select('id, full_name, email, role')
          .in('role', ['founder', 'doer']);
        
        if (data) {
          contactsList = data as Contact[];
        }
      }

      // Get unread counts for each contact
      for (const contact of contactsList) {
        const { count } = await supabase
          .from('direct_messages')
          .select('*', { count: 'exact', head: true })
          .eq('sender_id', contact.id)
          .eq('recipient_id', user.id)
          .is('read_at', null);
        
        contact.unread_count = count || 0;
      }

      setContacts(contactsList);
    } catch (error) {
      console.error('Error fetching contacts:', error);
    } finally {
      setLoading(false);
    }
  };

  const getInitials = (name: string | null, email: string) => {
    if (name) {
      return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    }
    return email.charAt(0).toUpperCase();
  };

  const handleSelectContact = (contact: Contact) => {
    setSelectedContact(contact);
    // Clear unread count when selecting
    setContacts(prev => prev.map(c => 
      c.id === contact.id ? { ...c, unread_count: 0 } : c
    ));
  };

  if (authLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-12 w-64" />
        <div className="grid md:grid-cols-3 gap-6">
          <Skeleton className="h-96" />
          <Skeleton className="h-96 md:col-span-2" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  const getPageTitle = () => {
    switch (profile?.role) {
      case 'founder':
        return 'Messages';
      case 'doer':
        return 'Client Messages';
      case 'doing_team':
      case 'admin':
        return 'All Messages';
      default:
        return 'Messages';
    }
  };

  const getPageSubtitle = () => {
    switch (profile?.role) {
      case 'founder':
        return 'Direct message with your assigned doer';
      case 'doer':
        return 'Communicate with your assigned founders';
      case 'doing_team':
      case 'admin':
        return 'View and send messages to all users';
      default:
        return '';
    }
  };

  return (
    <div className="p-4 lg:p-6 h-[calc(100vh-2rem)]">
      <PageHeader
        title={getPageTitle()}
        subtitle={getPageSubtitle()}
        className="mb-6"
      />

      <div className="grid md:grid-cols-3 gap-6 h-[calc(100%-5rem)]">
        {/* Contacts List */}
        <Card className="md:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">
              {profile?.role === 'founder' ? 'Your Doer' : 'Contacts'}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[calc(100vh-16rem)]">
              {loading ? (
                <div className="p-4 space-y-2">
                  <Skeleton className="h-16" />
                  <Skeleton className="h-16" />
                  <Skeleton className="h-16" />
                </div>
              ) : contacts.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground">
                  <User className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No contacts yet</p>
                  <p className="text-xs mt-1">
                    {profile?.role === 'founder' 
                      ? 'A doer will be assigned to you soon'
                      : 'Founders will appear here when assigned to you'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {contacts.map((contact) => (
                    <button
                      key={contact.id}
                      onClick={() => handleSelectContact(contact)}
                      className={cn(
                        'w-full p-4 text-left transition-colors hover:bg-secondary/50',
                        selectedContact?.id === contact.id && 'bg-secondary'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="w-10 h-10">
                          <AvatarFallback className="bg-primary/10 text-primary">
                            {getInitials(contact.full_name, contact.email)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-medium text-foreground truncate">
                              {contact.full_name || contact.email}
                            </h4>
                            {contact.unread_count && contact.unread_count > 0 && (
                              <Badge variant="default" className="shrink-0 h-5 w-5 p-0 flex items-center justify-center text-xs">
                                {contact.unread_count}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground capitalize">
                            {contact.role.replace('_', ' ')}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Chat Area */}
        <Card className="md:col-span-2 flex flex-col overflow-hidden">
          {selectedContact ? (
            <>
              <CardHeader className="border-b shrink-0">
                <div className="flex items-center gap-3">
                  <Avatar className="w-10 h-10">
                    <AvatarFallback className="bg-primary/10 text-primary">
                      {getInitials(selectedContact.full_name, selectedContact.email)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <CardTitle className="text-lg">
                      {selectedContact.full_name || selectedContact.email}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground capitalize">
                      {selectedContact.role.replace('_', ' ')}
                    </p>
                  </div>
                </div>
              </CardHeader>
              <div className="flex-1 overflow-hidden">
                <DirectChat 
                  recipientId={selectedContact.id}
                  recipientName={selectedContact.full_name || selectedContact.email}
                />
              </div>
            </>
          ) : (
            <CardContent className="flex-1 flex items-center justify-center">
              <div className="text-center text-muted-foreground">
                <MessageSquare className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <h3 className="font-medium text-foreground mb-1">Select a contact</h3>
                <p className="text-sm">Choose someone to start messaging</p>
              </div>
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}
