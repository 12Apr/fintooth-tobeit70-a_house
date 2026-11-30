import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
const PUBLIC = ["/login", "/auth/callback", "/auth/signout", "/privacy", "/terms"];
export async function middleware(request: NextRequest) {
  // Supabase redirects to the site root (already in the allow-list); forward the OAuth/email code to the real handler.
  if (request.nextUrl.pathname === "/" && request.nextUrl.searchParams.has("code")) { const u = request.nextUrl.clone(); u.pathname = "/auth/callback"; return NextResponse.redirect(u); }
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser(); // validated with Supabase, not just decoded
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC.some((p) => path === p || path.startsWith(p + "/"));
  if (!user && !isPublic) { const u = request.nextUrl.clone(); u.pathname = "/login"; u.search = ""; return NextResponse.redirect(u); }
  if (user && path === "/login") { const u = request.nextUrl.clone(); u.pathname = "/"; u.search = ""; return NextResponse.redirect(u); }
  return response;
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|webp|ico)$).*)"] };