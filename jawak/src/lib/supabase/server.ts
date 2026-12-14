import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { env, isSupabaseConfigured, publicEnv } from "@/lib/env";

/** Per-request Supabase client bound to the user's auth cookies (RLS applies). */
export async function getServerSupabase(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured()) return null;
  const store = await cookies();
  return createServerClient(publicEnv.supabaseUrl!, publicEnv.supabaseAnonKey!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component: cookies are read-only there; the proxy refreshes sessions.
        }
      },
    },
  });
}

/**
 * Service-role client — bypasses RLS. Server-only, used for aggregate writes (page views,
 * contact messages) and admin-verified operations. Never import from client code.
 */
export function getServiceSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured() || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
  return createClient(publicEnv.supabaseUrl!, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
}

export interface AdminContext {
  userId: string;
  email: string | undefined;
}

/** Verifies the session server-side AND the admin role in the database (not just a hidden link). */
export async function requireAdmin(): Promise<AdminContext | null> {
  const sb = await getServerSupabase();
  if (!sb) return null;
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return null;
  const { data, error } = await sb.rpc("is_admin");
  if (error || data !== true) return null;
  return { userId: auth.user.id, email: auth.user.email };
}
