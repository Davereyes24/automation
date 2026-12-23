import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, MoreVertical, Phone } from 'lucide-react';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import logoBlueGreen from '@/assets/brand/logo-blue-green.png';

const emailSchema = z.string().email('Invalid email address');
const passwordSchema = z.string().min(6, 'Password must be at least 6 characters');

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

export default function Index() {
  const navigate = useNavigate();
  const { user, signIn, signInWithGoogle, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  // Redirect if already logged in
  if (user && !authLoading) {
    return <Navigate to="/dashboard" replace />;
  }

  const validateForm = () => {
    const newErrors: { email?: string; password?: string } = {};
    
    const emailResult = emailSchema.safeParse(email);
    if (!emailResult.success) {
      newErrors.email = emailResult.error.errors[0].message;
    }

    const passwordResult = passwordSchema.safeParse(password);
    if (!passwordResult.success) {
      newErrors.password = passwordResult.error.errors[0].message;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setLoading(true);

    try {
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
    } finally {
      setLoading(false);
    }
  };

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
              <a
                href="/auth"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/auth');
                }}
                className="text-sm text-primary hover:underline font-medium"
              >
                Forgot Your Password?
              </a>
            </div>

            <Button 
              type="submit" 
              variant="accent"
              className="w-full h-12 font-semibold rounded-full"
              disabled={loading}
            >
              {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Log In
            </Button>
          </form>

          {/* Social Login */}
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

          {/* Sign up link */}
          <p className="mt-8 text-sm text-muted-foreground">
            Don't have an account?{' '}
            <a 
              href="/auth" 
              onClick={(e) => {
                e.preventDefault();
                navigate('/auth');
              }}
              className="text-primary hover:underline font-medium"
            >
              Sign up
            </a>
          </p>
        </div>
      </div>

      {/* Right Side - Dashboard Preview */}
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
    </div>
  );
}
