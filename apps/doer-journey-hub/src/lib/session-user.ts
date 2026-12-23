import { supabase } from "@/integrations/supabase/client";
import { coalesceInFlight } from "./request-coalescing";

// Browser-only in-flight deduplication; the server still validates each bearer.
const verify = coalesceInFlight(async (_userId: string) => supabase.auth.getUser());
export async function verifySessionUser() {
  const { data } = await supabase.auth.getSession();
  return verify(data.session?.user.id ?? "signed-out");
}