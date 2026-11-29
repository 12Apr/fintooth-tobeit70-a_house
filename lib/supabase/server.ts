import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
export function createClient() {
  const store = cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) { try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* server component: middleware refreshes */ } },
    },
  });
}
