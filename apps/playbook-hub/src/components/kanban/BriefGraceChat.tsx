import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Loader2, Sparkles, X, Minimize2, Maximize2, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { SchemaField } from './types';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  suggestions?: Suggestion[];
}

interface Suggestion {
  fieldId: string;
  fieldQuestion: string;
  value: string;
}

interface BriefGraceChatProps {
  playbookTitle: string;
  playbookDescription?: string;
  schema: SchemaField[];
  currentAnswers: Record<string, string | string[]>;
  onApplySuggestion: (fieldId: string, value: string) => void;
  onClose: () => void;
}

export function BriefGraceChat({
  playbookTitle,
  playbookDescription,
  schema,
  currentAnswers,
  onApplySuggestion,
  onClose,
}: BriefGraceChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [sessionId] = useState(() => crypto.randomUUID());
  const [hasSentContext, setHasSentContext] = useState(false);
  const [appliedSuggestions, setAppliedSuggestions] = useState<Set<string>>(new Set());
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { profile } = useAuth();

  // Get unanswered questions
  const getUnansweredQuestions = useCallback(() => {
    return schema
      .filter(f => f.field_type && f.question)
      .filter(f => {
        const value = currentAnswers[String(f.id)];
        return !value || (Array.isArray(value) ? value.length === 0 : !value.toString().trim());
      });
  }, [schema, currentAnswers]);

  // Build context message with playbook and business brief
  const buildContextMessage = useCallback(() => {
    const briefData = profile?.business_brief as Record<string, string> | undefined;
    
    // Build questions list from schema with IDs
    const questions = schema
      .filter(f => f.field_type && f.question)
      .map(f => `[ID:${f.id}] ${f.question}${f.options?.length ? ` (Options: ${f.options.join(', ')})` : ''}`)
      .join('\n');

    // Build current answers
    const answeredFields = Object.entries(currentAnswers)
      .filter(([_, v]) => v && (Array.isArray(v) ? v.length > 0 : v.toString().trim()))
      .map(([id, value]) => {
        const field = schema.find(f => String(f.id) === id);
        return `[ID:${id}] ${field?.question || `Question ${id}`}: ${Array.isArray(value) ? value.join(', ') : value}`;
      })
      .join('\n');

    return `[CONTEXT - Playbook Brief Assistance]
You are helping a user fill out a brief form for the playbook: "${playbookTitle}"
${playbookDescription ? `Description: ${playbookDescription}` : ''}

Questions in this brief (with field IDs):
${questions}

${answeredFields ? `Already answered:\n${answeredFields}` : 'No questions answered yet.'}

${briefData ? `User's Business Context:
- Company: ${briefData.companyName || 'Not provided'}
- Industry: ${briefData.industry || 'Not provided'}
- Target Audience: ${briefData.targetAudience || 'Not provided'}
- Products/Services: ${briefData.mainProducts || 'Not provided'}
- Unique Value: ${briefData.uniqueValue || 'Not provided'}
- Goals: ${briefData.goals || 'Not provided'}
- Challenges: ${briefData.challenges || 'Not provided'}` : ''}

IMPORTANT: When suggesting answers, format them as:
[SUGGESTION for ID:X] Your suggested answer here

This allows the user to click and auto-fill the form. Use the exact field ID from above.
Example: [SUGGESTION for ID:1] My suggested answer

Please help the user fill out this brief by suggesting personalized answers based on their business context.
[END CONTEXT]`;
  }, [playbookTitle, playbookDescription, schema, currentAnswers, profile]);

  // Parse suggestions from Grace's response
  const parseSuggestions = useCallback((content: string): Suggestion[] => {
    const suggestions: Suggestion[] = [];
    const regex = /\[SUGGESTION for ID:(\d+)\]\s*(.+?)(?=\[SUGGESTION|$)/gs;
    
    let match;
    while ((match = regex.exec(content)) !== null) {
      const fieldId = match[1];
      const value = match[2].trim();
      const field = schema.find(f => String(f.id) === fieldId);
      
      if (field && value) {
        suggestions.push({
          fieldId,
          fieldQuestion: field.question || `Question ${fieldId}`,
          value: value.replace(/\n+$/, '').trim(),
        });
      }
    }
    
    return suggestions;
  }, [schema]);

  // Clean content by removing suggestion markers for display
  const cleanContentForDisplay = (content: string): string => {
    return content
      .replace(/\[SUGGESTION for ID:\d+\]\s*/g, '**Suggestion:** ')
      .trim();
  };

  // Send context when chat opens
  useEffect(() => {
    if (!hasSentContext) {
      setHasSentContext(true);
      sendContextMessage();
    }
  }, [hasSentContext]);

  const sendContextMessage = async () => {
    setIsLoading(true);
    try {
      const contextMessage = buildContextMessage();
      const { data, error } = await supabase.functions.invoke('coach-grace-chat', {
        body: { message: contextMessage, sessionId },
      });

      if (error) throw error;

      const responseContent = data.output || data.response || "Hi! I'm here to help you fill out this brief. Tell me about what you're looking to achieve and I'll suggest answers for each question.";
      const suggestions = parseSuggestions(responseContent);

      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: responseContent,
        timestamp: new Date(),
        suggestions,
      };

      setMessages([assistantMessage]);
    } catch (error) {
      console.error('Error sending context:', error);
      setMessages([{
        id: crypto.randomUUID(),
        role: 'assistant',
        content: "Hi! I'm here to help you fill out this brief. What would you like help with?",
        timestamp: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [messages]);

  // Focus input when not minimized
  useEffect(() => {
    if (!isMinimized && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isMinimized]);

  const handleApplySuggestion = (suggestion: Suggestion) => {
    onApplySuggestion(suggestion.fieldId, suggestion.value);
    setAppliedSuggestions(prev => new Set([...prev, `${suggestion.fieldId}-${suggestion.value}`]));
  };

  const sendMessage = async () => {
    const trimmedInput = input.trim();
    if (!trimmedInput || isLoading) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: trimmedInput,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      // Include current form state in message for context
      const currentAnswersContext = Object.entries(currentAnswers)
        .filter(([_, v]) => v && (Array.isArray(v) ? v.length > 0 : v.toString().trim()))
        .map(([id, value]) => {
          const field = schema.find(f => String(f.id) === id);
          return `[ID:${id}] ${field?.question || `Q${id}`}: ${Array.isArray(value) ? value.join(', ') : value}`;
        })
        .join('\n');

      const unanswered = getUnansweredQuestions();
      const unansweredContext = unanswered.length > 0 
        ? `\n\nStill unanswered: ${unanswered.map(f => `[ID:${f.id}] ${f.question}`).join(', ')}`
        : '';

      const messageWithContext = `[Current answers:\n${currentAnswersContext || 'None yet'}${unansweredContext}]\n\nUser: ${trimmedInput}\n\nRemember to format suggestions as [SUGGESTION for ID:X] answer`;

      const { data, error } = await supabase.functions.invoke('coach-grace-chat', {
        body: { message: messageWithContext, sessionId },
      });

      if (error) throw error;

      const responseContent = data.output || data.response || data.message || 'I received your message but got an unexpected response format.';
      const suggestions = parseSuggestions(responseContent);

      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: responseContent,
        timestamp: new Date(),
        suggestions,
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Error sending message:', error);
      const errorMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: "I'm having trouble connecting right now. Please try again in a moment.",
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // Quick action to suggest all unanswered
  const askForAllSuggestions = () => {
    setInput('Please suggest answers for all the unanswered questions based on my business context.');
  };

  if (isMinimized) {
    return (
      <div 
        className="bg-accent/10 border border-accent/30 rounded-lg p-3 flex items-center justify-between cursor-pointer hover:bg-accent/20 transition-colors"
        onClick={() => setIsMinimized(false)}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent" />
          <span className="text-sm font-medium">Coach Grace is helping...</span>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); setIsMinimized(false); }}>
            <Maximize2 className="w-3.5 h-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); onClose(); }}>
            <X className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden flex flex-col" style={{ height: '380px' }}>
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-border bg-gradient-to-r from-accent/10 to-transparent">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-accent" />
          </div>
          <div>
            <h4 className="font-medium text-sm">Brief with Grace</h4>
            <p className="text-xs text-muted-foreground">Click suggestions to auto-fill</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setIsMinimized(true)}>
            <Minimize2 className="w-3.5 h-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose}>
            <X className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <ScrollArea ref={scrollAreaRef} className="flex-1 p-3">
        <div className="space-y-3">
          {messages.map((message) => (
            <div key={message.id} className="space-y-2">
              <div
                className={cn(
                  "flex",
                  message.role === 'user' ? "justify-end" : "justify-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-xl px-3 py-2 text-sm",
                    message.role === 'user'
                      ? "bg-accent text-accent-foreground rounded-br-sm"
                      : "bg-secondary text-secondary-foreground rounded-bl-sm"
                  )}
                >
                  <p className="whitespace-pre-wrap text-xs">
                    {message.role === 'assistant' 
                      ? cleanContentForDisplay(message.content)
                      : message.content
                    }
                  </p>
                </div>
              </div>
              
              {/* Suggestion buttons */}
              {message.suggestions && message.suggestions.length > 0 && (
                <div className="space-y-1.5 ml-2">
                  {message.suggestions.map((suggestion, idx) => {
                    const isApplied = appliedSuggestions.has(`${suggestion.fieldId}-${suggestion.value}`);
                    return (
                      <button
                        key={`${message.id}-${idx}`}
                        onClick={() => !isApplied && handleApplySuggestion(suggestion)}
                        disabled={isApplied}
                        className={cn(
                          "w-full text-left p-2 rounded-lg border transition-all text-xs",
                          isApplied
                            ? "bg-green-500/10 border-green-500/30 cursor-default"
                            : "bg-accent/5 border-accent/20 hover:bg-accent/10 hover:border-accent/40 cursor-pointer"
                        )}
                      >
                        <div className="flex items-start gap-2">
                          {isApplied ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-green-500 shrink-0 mt-0.5" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-muted-foreground truncate">
                              {suggestion.fieldQuestion}
                            </p>
                            <p className={cn(
                              "mt-0.5 line-clamp-2",
                              isApplied ? "text-green-600" : "text-foreground"
                            )}>
                              {suggestion.value}
                            </p>
                            {!isApplied && (
                              <p className="text-[10px] text-accent mt-1">Click to apply</p>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-secondary rounded-xl rounded-bl-sm px-3 py-2">
                <div className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Quick actions */}
      {getUnansweredQuestions().length > 0 && messages.length > 0 && !isLoading && (
        <div className="px-3 pb-2">
          <Button
            variant="ghost"
            size="sm"
            className="w-full h-7 text-xs text-accent hover:text-accent hover:bg-accent/10"
            onClick={askForAllSuggestions}
          >
            <Sparkles className="w-3 h-3 mr-1.5" />
            Suggest all unanswered ({getUnansweredQuestions().length})
          </Button>
        </div>
      )}

      {/* Input */}
      <div className="p-3 border-t border-border bg-background/50">
        <div className="flex items-center gap-2">
          <Input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask for help with any question..."
            disabled={isLoading}
            className="flex-1 h-8 text-sm bg-secondary/50 border-0 focus-visible:ring-1 focus-visible:ring-accent"
          />
          <Button
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
            size="icon"
            className="shrink-0 h-8 w-8 bg-accent hover:bg-accent/90"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
