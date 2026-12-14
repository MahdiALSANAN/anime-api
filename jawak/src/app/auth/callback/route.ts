import { NextResponse, type NextRequest } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";

/** Email sign-in link → exchange the one-time code for a session cookie. */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const next = req.nextUrl.searchParams.get("next");
  // Only allow same-site relative redirects.
  const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : "/account";
  if (code) {
    const sb = await getServerSupabase();
    if (sb) {
      const { error } = await sb.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL(dest, req.nextUrl.origin));
    }
  }
  return NextResponse.redirect(new URL("/account?error=auth", req.nextUrl.origin));
}
