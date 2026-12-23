import { useState, useEffect, useRef } from 'react';
import { MessageSquare, Send, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

interface Message {
  id: string;
  content: string;
  sender_id: string;
  recipient_id: string;
  created_at: string;
  read_at: string | null;
  sender?: {
    full_name: string | null;
    email: string;
  };
}

interface DirectChatProps {
  recipientId: string;
  recipientName: string;
}

export function DirectChat({ recipientId, recipientName }: DirectChatProps) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user || !recipientId) return;
    
    fetchMessages();

    // Real-time subscription for new messages
    const channel = supabase
      .channel(`direct-messages-${user.id}-${recipientId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'direct_messages',
        },
        async (payload) => {
          const newMsg = payload.new as any;
          // Only add if it's between these two users
          if (
            (newMsg.sender_id === user.id && newMsg.recipient_id === recipientId) ||
            (newMsg.sender_id === recipientId && newMsg.recipient_id === user.id)
          ) {
            // Fetch with sender info
            const { data } = await supabase
              .from('direct_messages')
              .select('*, sender:profiles!direct_messages_sender_id_fkey(full_name, email)')
              .eq('id', newMsg.id)
              .single();

            if (data) {
              setMessages(prev => {
                // Avoid duplicates
                if (prev.find(m => m.id === data.id)) return prev;
                return [...prev, data as Message];
              });
              
              // Mark as read if we're the recipient
              if (newMsg.recipient_id === user.id) {
                await supabase
                  .from('direct_messages')
                  .update({ read_at: new Date().toISOString() })
                  .eq('id', newMsg.id);
              }
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, recipientId]);

  useEffect(() => {
    // Scroll to bottom when new messages arrive
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const fetchMessages = async () => {
    if (!user) return;
    
    try {
      // Get messages sent by current user to recipient
      const { data: sentData, error: sentError } = await supabase
        .from('direct_messages')
        .select('*, sender:profiles!direct_messages_sender_id_fkey(full_name, email)')
        .eq('sender_id', user.id)
        .eq('recipient_id', recipientId);

      // Get messages received by current user from recipient
      const { data: receivedData, error: receivedError } = await supabase
        .from('direct_messages')
        .select('*, sender:profiles!direct_messages_sender_id_fkey(full_name, email)')
        .eq('sender_id', recipientId)
        .eq('recipient_id', user.id);

      if (sentError) throw sentError;
      if (receivedError) throw receivedError;

      // Combine and sort by created_at
      const allMessages = [...(sentData || []), ...(receivedData || [])].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      
      setMessages(allMessages as Message[]);

      // Mark unread messages as read
      const unreadMessages = (receivedData || []).filter((m: any) => !m.read_at);
      if (unreadMessages.length > 0) {
        await supabase
          .from('direct_messages')
          .update({ read_at: new Date().toISOString() })
          .in('id', unreadMessages.map((m: any) => m.id));
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !user) return;

    setSending(true);
    try {
      const { error } = await supabase.from('direct_messages').insert({
        sender_id: user.id,
        recipient_id: recipientId,
        content: newMessage.trim(),
      });

      if (!error) {
        setNewMessage('');
      }
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSending(false);
    }
  };

  const getInitials = (name: string | null, email: string) => {
    if (name) {
      return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    }
    return email.charAt(0).toUpperCase();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <ScrollArea className="flex-1 p-4" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-muted-foreground">
            <div className="text-center py-12">
              <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p className="font-medium">No messages yet</p>
              <p className="text-sm">Start the conversation with {recipientName}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((message) => {
              const isOwn = message.sender_id === user?.id;
              const senderName = message.sender?.full_name || message.sender?.email || 'Unknown';

              return (
                <div
                  key={message.id}
                  className={cn(
                    'flex gap-3',
                    isOwn ? 'flex-row-reverse' : 'flex-row'
                  )}
                >
                  <Avatar className="w-8 h-8 shrink-0">
                    <AvatarFallback className={cn(
                      'text-xs',
                      isOwn ? 'bg-primary text-primary-foreground' : 'bg-muted'
                    )}>
                      {getInitials(message.sender?.full_name || null, message.sender?.email || '')}
                    </AvatarFallback>
                  </Avatar>
                  <div className={cn('max-w-[75%]', isOwn && 'text-right')}>
                    <p className="text-xs text-muted-foreground mb-1">
                      {isOwn ? 'You' : senderName}
                    </p>
                    <div
                      className={cn(
                        'p-3 rounded-lg',
                        isOwn
                          ? 'bg-primary text-primary-foreground rounded-tr-none'
                          : 'bg-muted text-foreground rounded-tl-none'
                      )}
                    >
                      <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(message.created_at).toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>
      <div className="p-4 border-t">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex gap-2"
        >
          <Input
            placeholder={`Message ${recipientName}...`}
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            disabled={sending}
            className="flex-1"
          />
          <Button type="submit" disabled={sending || !newMessage.trim()}>
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
