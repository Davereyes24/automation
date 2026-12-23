import { createMiddleware } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";

// Refresh a little before expiry so a token never lapses in flight.
const REFRESH_MARGIN_S = 120;

function tokenExpiresAt(token: string): number | null {
  try {
    const payload = (token.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload)) as { exp?: number };
    return typeof exp === "number" ? exp : null;
  } catch {
    return null;
  }
}

async function currentToken(forceRefresh = false): Promise<string | undefined> {
  if (forceRefresh) {
    const { data } = await supabase.auth.refreshSession();
    return data.session?.access_token;
  }
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const exp = token ? tokenExpiresAt(token) : null;
  if (token && exp !== null && exp - Date.now() / 1000 < REFRESH_MARGIN_S) {
    return (await currentToken(true)) ?? token;
  }
  return token;
}

function isRetryableBody(body: BodyInit | null | undefined) {
  return body == null || typeof body === "string" || body instanceof FormData || body instanceof URLSearchParams;
}

/**
 * Attaches the signed-in user's access token to every server function call.
 * When the server rejects the token (expired after the tab slept, or rotated by
 * another tab), it refreshes the session once and resends the same request.
 */
export const attachSupabaseAuthWithRetry = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    const token = await currentToken();
    const retryingFetch: typeof fetch = async (input, init) => {
      const response = await fetch(input, init);
      if (response.ok || !isRetryableBody(init?.body)) return response;
      const text = await response.clone().text().catch(() => "");
      if (!text.includes("Unauthorized:")) return response;
      const fresh = await currentToken(true);
      if (!fresh || fresh === token) return response;
      const headers = new Headers(init?.headers);
      headers.set("Authorization", `Bearer ${fresh}`);
      return fetch(input, { ...init, headers });
    };
    return next({
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      fetch: retryingFetch,
    });
  },
);
