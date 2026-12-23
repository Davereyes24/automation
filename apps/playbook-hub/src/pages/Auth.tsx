import { useState, useEffect } from 'react';
import { useNavigate, Navigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Mail, Lock, User, KeyRound, MoreVertical, Phone } from 'lucide-react';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import logoBlueGreen from '@/assets/brand/logo-blue-green.png';

const emailSchema = z.string().email('Invalid email address');
const passwordSchema = z.string().min(6, 'Password must be at least 6 characters');
const confirmPasswordSchema = z.string().min(6, 'Password must be at least 6 characters');

type AuthMode = 'signin' | 'signup' | 'set-password' | 'forgot-password';
type AppRole = 'founder' | 'doer' | 'doing_team';

const roleLabels: Record<AppRole, string> = {
  founder: 'Founder',
  doer: 'Doer',
  doing_team: 'Doing Team',
};

// Sample playbook cards data for preview
const samplePlaybooks = [
  {
    id: 1,
    badge: 'Deliver + Delight',
    badgeColor: 'bg-emerald-500',
    title: 'Client Onboarding Email Nurture',
    image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400&h=200&fit=crop',
    status: 'briefed',
  },
  {
    id: 2,
    badge: 'Nurture Relationships',
    badgeColor: 'bg-violet-500',
    title: 'Pre-Consult Email Nurture',
    image: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400&h=200&fit=crop',
    status: 'in_progress',
  },
  {
    id: 3,
    badge: 'Capture Leads',
    badgeColor: 'bg-blue-500',
    title: 'Lead Magnet to Consult Metrics',
    image: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400&h=200&fit=crop',
    status: 'in_progress',
  },
  {
    id: 4,
    badge: 'Attract Traffic',
    badgeColor: 'bg-purple-500',
    title: 'Create + Schedule Social Media',
    image: 'https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=400&h=200&fit=crop',
    status: 'to_brief',
  },
];

export default function Auth() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, signIn, signUp, signInWithGoogle, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [tokenType, setTokenType] = useState<'invite' | 'recovery' | 'signup' | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<AppRole>('founder');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; confirmPassword?: string }>({});
  const [checkingToken, setCheckingToken] = useState(true);
  const [resetEmailSent, setResetEmailSent] = useState(false);

  // Check for invite token in URL hash (Supabase returns tokens in hash)
  useEffect(() => {
    const checkForInviteToken = async () => {
      setCheckingToken(true);
      
      // Check URL hash for tokens (Supabase auth uses hash-based tokens)
      const hashParams = new URLSearchParams(window.location.hash.substring(1));
      const accessToken = hashParams.get('access_token');
      const type = hashParams.get('type');
      
      // Also check for error in hash
      const error = hashParams.get('error');
      const errorDescription = hashParams.get('error_description');
      
      if (error) {
        toast({
          title: 'Link expired or invalid',
          description: errorDescription || 'Please request a new invitation.',
          variant: 'destructive',
        });
        setCheckingToken(false);
        return;
      }
      
      if (accessToken && (type === 'invite' || type === 'recovery' || type === 'signup')) {
        setTokenType(type as 'invite' | 'recovery' | 'signup');
        // Set the session using the token
        const { data, error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: hashParams.get('refresh_token') || '',
        });
        
        if (sessionError) {
          console.error('Session error:', sessionError);
          toast({
            title: 'Invalid or expired link',
            description: 'Please request a new invitation.',
            variant: 'destructive',
          });
        } else if (data.user) {
          // User is now authenticated, show password setup form
          setMode('set-password');
          setEmail(data.user.email || '');
          // Clear the hash from URL
          window.history.replaceState(null, '', window.location.pathname);
        }
      }
      
      setCheckingToken(false);
    };
    
    checkForInviteToken();
  }, [toast]);

  // Redirect if already logged in and not setting password
  if (user && !authLoading && mode !== 'set-password') {
    return <Navigate to="/dashboard" replace />;
  }

  const validateForm = () => {
    const newErrors: { email?: string; password?: string; confirmPassword?: string } = {};
    
    if (mode !== 'set-password') {
      const emailResult = emailSchema.safeParse(email);
      if (!emailResult.success) {
        newErrors.email = emailResult.error.errors[0].message;
      }
    }

    const passwordResult = passwordSchema.safeParse(password);
    if (!passwordResult.success) {
      newErrors.password = passwordResult.error.errors[0].message;
    }

    if (mode === 'set-password') {
      if (password !== confirmPassword) {
        newErrors.confirmPassword = 'Passwords do not match';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({ password });
      
      if (error) {
        toast({
          title: 'Failed to set password',
          description: error.message,
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Password set successfully!',
          description: 'You can now access your dashboard.',
        });
        navigate('/dashboard');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const emailResult = emailSchema.safeParse(email);
    if (!emailResult.success) {
      setErrors({ email: emailResult.error.errors[0].message });
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth`,
      });
      
      if (error) {
        toast({
          title: 'Failed to send reset email',
          description: error.message,
          variant: 'destructive',
        });
      } else {
        setResetEmailSent(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth`,
      });
      
      if (error) {
        toast({
          title: 'Failed to resend email',
          description: error.message,
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Email resent!',
          description: 'Check your inbox for a password reset link.',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setLoading(true);

    try {
      if (mode === 'signin') {
        const { error } = await signIn(email, password);
        if (error) {
          toast({
            title: 'Sign in failed',
            description: error.message,
            variant: 'destructive',
          });
        } else {
          navigate('/dashboard');
        }
      } else {
        const { error } = await signUp(email, password, fullName, role);
        if (error) {
          if (error.message.includes('already registered')) {
            toast({
              title: 'Account exists',
              description: 'This email is already registered. Please sign in instead.',
              variant: 'destructive',
            });
          } else {
            toast({
              title: 'Sign up failed',
              description: error.message,
              variant: 'destructive',
            });
          }
        } else {
          toast({
            title: 'Account created!',
            description: 'You can now access your dashboard.',
          });
          navigate('/dashboard');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const getStatusButton = (status: string) => {
    switch (status) {
      case 'briefed':
        return { text: 'View Brief →', style: 'bg-accent text-black' };
      case 'in_progress':
        return { text: 'View Project →', style: 'bg-accent text-black' };
      case 'to_brief':
        return { text: 'Complete Brief →', style: 'bg-accent text-black' };
      default:
        return { text: 'View →', style: 'bg-accent text-black' };
    }
  };

  // Lock icon illustration for forgot password
  const LockIllustration = () => (
    <div className="hidden lg:flex flex-1 items-center justify-center p-8 relative overflow-hidden" 
         style={{ background: 'linear-gradient(135deg, hsl(250, 84%, 54%) 0%, hsl(260, 100%, 25%) 100%)' }}>
      <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-transparent" />
      
      <div className="relative z-10 flex items-center justify-center">
        {/* Lock illustration */}
        <div className="relative">
          <div className="w-48 h-48 rounded-full bg-white/10 flex items-center justify-center">
            <svg width="120" height="140" viewBox="0 0 120 140" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Lock body */}
              <rect x="15" y="55" width="90" height="75" rx="8" fill="white" stroke="hsl(250, 84%, 54%)" strokeWidth="3"/>
              {/* Lock shackle */}
              <path d="M30 55V40C30 23.4315 43.4315 10 60 10C76.5685 10 90 23.4315 90 40V55" stroke="#9CA3AF" strokeWidth="8" strokeLinecap="round"/>
              {/* Password dots background */}
              <rect x="25" y="90" width="70" height="25" rx="4" fill="hsl(250, 84%, 94%)"/>
              {/* Password dots */}
              <circle cx="40" cy="102" r="4" fill="hsl(250, 84%, 54%)"/>
              <circle cx="52" cy="102" r="4" fill="hsl(250, 84%, 54%)"/>
              <circle cx="64" cy="102" r="4" fill="hsl(250, 84%, 54%)"/>
              <circle cx="76" cy="102" r="4" fill="hsl(250, 84%, 54%)"/>
              <circle cx="88" cy="102" r="4" fill="hsl(250, 84%, 54%)"/>
            </svg>
          </div>
          {/* Question mark badge */}
          <div className="absolute -bottom-2 -right-2 w-12 h-12 rounded-full bg-accent flex items-center justify-center text-black font-bold text-xl">
            ?
          </div>
        </div>
      </div>
    </div>
  );

  // Mailbox illustration for email sent success
  const MailboxIllustration = () => (
    <div className="hidden lg:flex flex-1 items-center justify-center p-8 relative overflow-hidden" 
         style={{ background: 'linear-gradient(135deg, hsl(250, 84%, 54%) 0%, hsl(260, 100%, 25%) 100%)' }}>
      <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-transparent" />
      
      <div className="relative z-10 flex items-center justify-center">
        {/* Mailbox illustration */}
        <div className="relative">
          <div className="w-48 h-48 rounded-full bg-white/10 flex items-center justify-center">
            <svg width="140" height="140" viewBox="0 0 140 140" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Mailbox post */}
              <rect x="58" y="90" width="8" height="40" fill="#9CA3AF"/>
              {/* Mailbox body */}
              <rect x="20" y="40" width="100" height="55" rx="6" fill="white" stroke="hsl(250, 84%, 54%)" strokeWidth="2"/>
              {/* Mailbox door */}
              <rect x="25" y="50" width="40" height="35" rx="2" fill="hsl(250, 84%, 94%)"/>
              {/* Flag */}
              <rect x="115" y="35" width="6" height="45" fill="hsl(150, 100%, 50%)"/>
              <path d="M121 35L140 47L121 59V35Z" fill="hsl(150, 100%, 50%)"/>
              {/* Letter coming out */}
              <g transform="translate(45, 20) rotate(-15)">
                <rect width="50" height="35" rx="2" fill="white" stroke="hsl(250, 84%, 54%)" strokeWidth="1.5"/>
                <path d="M0 5L25 22L50 5" stroke="hsl(250, 84%, 54%)" strokeWidth="1.5" fill="none"/>
              </g>
              {/* Decorative dots */}
              <circle cx="30" cy="25" r="3" fill="hsl(150, 100%, 50%)"/>
              <circle cx="110" cy="20" r="2" fill="hsl(150, 100%, 50%)"/>
            </svg>
          </div>
          {/* Dotted trail */}
          <svg className="absolute -top-6 -right-6" width="60" height="60" viewBox="0 0 60 60" fill="none">
            <path d="M5 55 Q 30 30, 55 5" stroke="hsl(150, 100%, 50%)" strokeWidth="2" strokeDasharray="4 4" fill="none"/>
            <circle cx="55" cy="5" r="4" fill="hsl(150, 100%, 50%)"/>
          </svg>
        </div>
      </div>
    </div>
  );

  // Preview cards component for right side
  const PreviewCards = () => (
    <div className="hidden lg:flex flex-1 items-center justify-center p-8 relative overflow-hidden" 
         style={{ background: 'linear-gradient(135deg, hsl(250, 84%, 54%) 0%, hsl(260, 100%, 25%) 100%)' }}>
      {/* Gradient overlay for depth */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-transparent" />
      
      <div className="relative z-10 bg-white/10 backdrop-blur-sm rounded-3xl p-6 shadow-2xl max-w-xl w-full border border-white/20">
        {/* Playbook Cards Grid */}
        <div className="grid grid-cols-2 gap-4">
          {samplePlaybooks.map((playbook) => {
            const buttonInfo = getStatusButton(playbook.status);
            return (
              <div 
                key={playbook.id}
                className="bg-card rounded-xl overflow-hidden shadow-lg border border-border/30"
              >
                {/* Badge and Menu */}
                <div className="p-3 flex items-center justify-between">
                  <span className={`px-2 py-1 rounded text-xs font-medium text-white ${playbook.badgeColor}`}>
                    {playbook.badge}
                  </span>
                  <button className="text-muted-foreground hover:text-foreground">
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </div>

                {/* Title */}
                <div className="px-3 pb-2">
                  <h3 className="font-semibold text-sm text-foreground line-clamp-2">
                    {playbook.title}
                  </h3>
                </div>

                {/* Image */}
                <div className="px-3 pb-3">
                  <div className="rounded-lg overflow-hidden bg-secondary/50 h-20">
                    <img 
                      src={playbook.image} 
                      alt={playbook.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                {/* Action Button */}
                <div className="px-3 pb-3">
                  <button className={`w-full py-2 rounded-full text-xs font-semibold ${buttonInfo.style}`}>
                    {buttonInfo.text}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  // Social login component
  const handleGoogleSignIn = async () => {
    const { error } = await signInWithGoogle();
    if (error) {
      toast({
        title: 'Google sign-in failed',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const SocialLogin = () => (
    <div className="mt-8 flex items-center gap-4">
      <button className="w-10 h-10 rounded-md border border-border flex items-center justify-center hover:bg-secondary transition-colors">
        <Phone className="w-5 h-5 text-muted-foreground" />
      </button>
      <button 
        onClick={handleGoogleSignIn}
        className="w-10 h-10 rounded-md border border-border flex items-center justify-center hover:bg-secondary transition-colors"
      >
        <svg className="w-5 h-5" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
      </button>
      <button className="w-10 h-10 rounded-md border border-border flex items-center justify-center hover:bg-secondary transition-colors">
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
        </svg>
      </button>
      <span className="text-sm text-primary font-medium">Or sign in with</span>
    </div>
  );

  if (checkingToken) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Forgot password - email sent success state
  if (mode === 'forgot-password' && resetEmailSent) {
    return (
      <div className="min-h-screen flex bg-background">
        {/* Left Side - Success Message */}
        <div className="flex-1 flex flex-col justify-center px-8 lg:px-16 xl:px-24">
          {/* Logo */}
          <div className="absolute top-8 left-8">
            <img src={logoBlueGreen} alt="Example Co" className="h-8" />
          </div>

          <div className="max-w-md w-full mx-auto lg:mx-0">
            {/* Success Message */}
            <div className="mb-8">
              <h1 className="text-3xl lg:text-4xl font-bold text-foreground mb-2">
                Your password link has been sent!
              </h1>
              <p className="text-muted-foreground mt-4">
                Enter your details to log in to your Example Co Dashboard
              </p>
            </div>

            <Button 
              variant="accent"
              className="w-full h-12 font-semibold rounded-full"
              onClick={() => {
                setMode('signin');
                setResetEmailSent(false);
                setEmail('');
                setErrors({});
              }}
            >
              Return to Log In
            </Button>

            <SocialLogin />
          </div>
        </div>

        <MailboxIllustration />
      </div>
    );
  }

  // Forgot password form
  if (mode === 'forgot-password') {
    return (
      <div className="min-h-screen flex bg-background">
        {/* Left Side - Form */}
        <div className="flex-1 flex flex-col justify-center px-8 lg:px-16 xl:px-24">
          {/* Logo */}
          <div className="absolute top-8 left-8">
            <img src={logoBlueGreen} alt="Example Co" className="h-8" />
          </div>

          <div className="max-w-md w-full mx-auto lg:mx-0">
            {/* Welcome Text */}
            <div className="mb-8">
              <h1 className="text-3xl lg:text-4xl font-bold text-foreground mb-2">
                Lost your password?
              </h1>
              <h2 className="text-3xl lg:text-4xl font-bold text-foreground">
                Enter your email to recover...
              </h2>
            </div>

            <form onSubmit={handleForgotPassword} className="space-y-6">
              <div className="space-y-2">
                <Input
                  id="email"
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors({ ...errors, email: undefined });
                  }}
                  className="h-12 bg-background border-l-4 border-l-primary border-t-0 border-r-0 border-b-0 rounded-none pl-4 focus-visible:ring-0 focus-visible:border-l-primary"
                  required
                />
                {errors.email && (
                  <p className="text-xs text-destructive">{errors.email}</p>
                )}
              </div>

              <Button 
                type="submit" 
                variant="accent"
                className="w-full h-12 font-semibold rounded-full"
                disabled={loading}
              >
                {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Submit
              </Button>
            </form>

            <div className="mt-6 text-center">
              <span className="text-sm text-muted-foreground">Didn't receive code? </span>
              <button
                type="button"
                onClick={handleResendCode}
                disabled={loading || !email}
                className="text-sm text-primary hover:underline font-medium"
              >
                Resend
              </button>
            </div>

            <SocialLogin />
          </div>
        </div>

        <LockIllustration />
      </div>
    );
  }

  // Password setup form for invited users
  if (mode === 'set-password') {
    return (
      <div className="min-h-screen flex bg-background">
        {/* Left Side - Form */}
        <div className="flex-1 flex flex-col justify-center px-8 lg:px-16 xl:px-24">
          {/* Logo */}
          <div className="absolute top-8 left-8">
            <img src={logoBlueGreen} alt="Example Co" className="h-8" />
          </div>

          <div className="max-w-md w-full mx-auto lg:mx-0">
            {/* Welcome Text */}
            <div className="mb-8">
              <h1 className="text-3xl lg:text-4xl font-bold text-foreground mb-2">
                {tokenType === 'recovery' ? 'Change Your Password' : 'Set Your Password'}
              </h1>
              <p className="text-muted-foreground mt-4">
                {tokenType === 'recovery' 
                  ? 'Enter a new password for your account.'
                  : 'Welcome! Please create a password to complete your account setup.'}
              </p>
            </div>

            <form onSubmit={handleSetPassword} className="space-y-6">
              <div className="space-y-2">
                <Input
                  id="email"
                  type="email"
                  value={email}
                  className="h-12 bg-muted border-l-4 border-l-primary border-t-0 border-r-0 border-b-0 rounded-none pl-4"
                  disabled
                />
              </div>

              <div className="space-y-2">
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="New Password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errors.password) setErrors({ ...errors, password: undefined });
                    }}
                    className="h-12 bg-background border-l-4 border-l-primary border-t-0 border-r-0 border-b-0 rounded-none pl-4 pr-10 focus-visible:ring-0"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-destructive">{errors.password}</p>
                )}
              </div>

              <div className="space-y-2">
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Confirm Password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errors.confirmPassword) setErrors({ ...errors, confirmPassword: undefined });
                    }}
                    className="h-12 bg-background border-l-4 border-l-primary border-t-0 border-r-0 border-b-0 rounded-none pl-4 pr-10 focus-visible:ring-0"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="text-xs text-destructive">{errors.confirmPassword}</p>
                )}
              </div>

              <Button 
                type="submit" 
                variant="accent"
                className="w-full h-12 font-semibold rounded-full"
                disabled={loading}
              >
                {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Set Password & Continue
              </Button>
            </form>
          </div>
        </div>

        <PreviewCards />
      </div>
    );
  }

  // Main signin/signup form
  return (
    <div className="min-h-screen flex bg-background">
      {/* Left Side - Login Form */}
      <div className="flex-1 flex flex-col justify-center px-8 lg:px-16 xl:px-24">
        {/* Logo */}
        <div className="absolute top-8 left-8">
          <img src={logoBlueGreen} alt="Example Co" className="h-8" />
        </div>

        <div className="max-w-md w-full mx-auto lg:mx-0">
          {/* Welcome Text */}
          <div className="mb-8">
            <h1 className="text-3xl lg:text-4xl font-bold text-foreground mb-2">
              Welcome Back
            </h1>
            <p className="text-muted-foreground mt-4">
              Enter your details to log in to your Example Co Dashboard
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {mode === 'signup' && (
              <>
                <div className="space-y-2">
                  <Input
                    id="fullName"
                    type="text"
                    placeholder="Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-12 bg-background border-l-4 border-l-primary border-t-0 border-r-0 border-b-0 rounded-none pl-4 focus-visible:ring-0"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Select value={role} onValueChange={(value: AppRole) => setRole(value)}>
                    <SelectTrigger className="h-12 bg-background border-l-4 border-l-primary border-t-0 border-r-0 border-b-0 rounded-none pl-4 focus:ring-0">
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(roleLabels).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div className="space-y-2">
              <Input
                id="email"
                type="email"
                placeholder="Email ID"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors({ ...errors, email: undefined });
                }}
                className="h-12 bg-background border-l-4 border-l-primary border-t-0 border-r-0 border-b-0 rounded-none pl-4 focus-visible:ring-0"
                required
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email}</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors({ ...errors, password: undefined });
                  }}
                  className="h-12 bg-background border-l-4 border-l-primary border-t-0 border-r-0 border-b-0 rounded-none pl-4 pr-10 focus-visible:ring-0"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password}</p>
              )}
            </div>

            {mode === 'signin' && (
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="remember" 
                    checked={rememberMe}
                    onCheckedChange={(checked) => setRememberMe(checked as boolean)}
                    className="border-muted-foreground"
                  />
                  <label
                    htmlFor="remember"
                    className="text-sm text-muted-foreground cursor-pointer"
                  >
                    Remember Me
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot-password');
                    setErrors({});
                  }}
                  className="text-sm text-primary hover:underline font-medium"
                >
                  Forgot Your Password?
                </button>
              </div>
            )}

            <Button 
              type="submit" 
              variant="accent"
              className="w-full h-12 font-semibold rounded-full"
              disabled={loading}
            >
              {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {mode === 'signin' ? 'Log In' : 'Sign Up'}
            </Button>
          </form>

          {/* Social Login */}
          {mode === 'signin' && <SocialLogin />}

          {/* Toggle signin/signup */}
          <p className="mt-8 text-sm text-muted-foreground">
            {mode === 'signin' ? "Don't have an account? " : "Already have an account? "}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                setErrors({});
              }}
              className="text-primary hover:underline font-medium"
            >
              {mode === 'signin' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>

      {/* Right Side - Dashboard Preview */}
      <PreviewCards />
    </div>
  );
}