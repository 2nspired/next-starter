import "server-only";

import { createClient } from "@supabase/supabase-js";

import { env } from "@/env";

/**
 * Supabase client with full access: it bypasses row-level security.
 * Use it for admin work such as deleting users, never with unchecked user input.
 */
export function createAdminClient() {
	return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
		auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
	});
}
