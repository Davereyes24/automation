import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { CoachGraceWidget } from "@/components/chat/CoachGraceWidget";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import DoingBlueprint from "./pages/DoingBlueprint";
import Teams from "./pages/Teams";
import BusinessBrief from "./pages/BusinessBrief";
import Messages from "./pages/Messages";
import Settings from "./pages/Settings";
import Admin from "./pages/Admin";
import DoerDashboard from "./pages/DoerDashboard";
import TeamMemberDashboard from "./pages/TeamMemberDashboard";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/doing-blueprint" element={<DoingBlueprint />} />
              <Route path="/teams" element={<Teams />} />
              <Route path="/business-brief" element={<BusinessBrief />} />
              <Route path="/messages" element={<Messages />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/my-assignments" element={<DoerDashboard />} />
              <Route path="/my-team-projects" element={<TeamMemberDashboard />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
          <CoachGraceWidget />
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
