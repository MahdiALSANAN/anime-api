import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the Supabase session cookie on account/admin routes only, so public pages stay
 * fully cacheable. This is NOT the authorization layer: /admin re-checks the admin role on
 * the server and the database enforces it with RLS.
 */
export async function proxy(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let res = NextResponse.next({ request: req });
  if (!url || !key) return res;

  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) req.cookies.set(name, value);
        res = NextResponse.next({ request: req });
        for (const { name, value, options } of list) res.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await sb.auth.getUser();

  // Optimistic redirect for signed-out visitors (the real check happens on the server).
  if (!data.user && req.nextUrl.pathname.startsWith("/admin")) {
    return NextResponse.redirect(new URL("/account", req.url));
  }
  return res;
}

export const config = {
  matcher: ["/account/:path*", "/admin/:path*", "/auth/:path*", "/api/account/:path*"],
};
