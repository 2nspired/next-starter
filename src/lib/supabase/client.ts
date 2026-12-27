import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase client for Client Components. Reads the settings directly, because `@/env` would send its
 * whole validation library to the browser. The build has already checked them.
 */
export function createClient() {
	return createBrowserClient(
		process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
		process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
		{ cookieOptions: { secure: process.env.NODE_ENV === "production" } }
	);
}
