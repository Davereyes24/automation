import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { GraduationCap, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { checkMyDuAccess, type DuAccess } from "@/lib/learning-lab.functions";
import { BrandMark } from "@/components/brand-mark";

/** Live Doers University enrollment check for the signed-in person. */
export function duAccessOptions(userId?: string) {
  return {
    queryKey: ["du-access", userId ?? "session"],
    queryFn: () => checkMyDuAccess(),
    staleTime: 5 * 60 * 1000,
    retry: 1,
    // Enrollment does not change mid-session; refetching on tab focus would put a
    // failed check back into the pending state and flash the full-screen gate.
    refetchOnWindowFocus: false,
  };
}

export function useDuAccess() {
  return useQuery<DuAccess>(duAccessOptions());
}

/** Full-screen message shown when the account has no DU enrollment. */
export function NotEnrolledScreen({ email }: { email?: string | null }) {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/60 px-6">
      <div className="panel w-full max-w-md space-y-5 p-8 text-center">
        <div className="flex justify-center">
          <BrandMark />
        </div>
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary-soft">
          <GraduationCap className="size-7 text-primary" aria-hidden />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-xl font-bold">Doers University enrollment required</h1>
          <p className="text-sm text-muted-foreground">
            Doer GO is available to learners enrolled in Doers University.
            {email ? (
              <>
                {" "}
                We couldn't find a Doers University enrollment for{" "}
                <span className="font-semibold text-foreground">{email}</span>.
              </>
            ) : (
              " We couldn't find a Doers University enrollment for this account."
            )}{" "}
            If you believe this is a mistake, please contact your Training Facilitator so they can
            link your Learning Lab record.
          </p>
        </div>
        <button
          onClick={async () => {
            await supabase.auth.signOut();
            navigate({ to: "/auth", replace: true });
          }}
          className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <LogOut className="size-4" aria-hidden /> Sign out
        </button>
      </div>
    </div>
  );
}

/** Full-screen loading state while the enrollment check runs. */
export function AccessCheckingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
      Checking your Doers University enrollment…
    </div>
  );
}
