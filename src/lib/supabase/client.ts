import { createBrowserClient } from "@supabase/ssr";

import { env } from "@/env";

/** Supabase client for Client Components. */
export function createClient() {
	return createBrowserClient(
		env.NEXT_PUBLIC_SUPABASE_URL,
		env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
		{ cookieOptions: { secure: process.env.NODE_ENV === "production" } }
	);
}
