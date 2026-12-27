import "server-only";

import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies, headers } from "next/headers";

import { env, isSupabaseConfigured } from "@/env";
import { serverOptions } from "@/lib/supabase/server-options";

/** Supabase client for Server Components, Server Actions and Route Handlers. Create one per request. */
export async function createClient() {
	if (!isSupabaseConfigured) {
		throw new Error("Supabase is not configured. Copy .env.example to .env.local and fill it in.");
	}

	const [cookieStore, requestHeaders] = await Promise.all([cookies(), headers()]);

	// Supabase compares the token's expiry with the clock, which Next.js doesn't allow while it
	// prefetches a page. This waits for the real request, and does nothing inside "use cache: private".
	await io();

	return createServerClient(
		env.NEXT_PUBLIC_SUPABASE_URL,
		env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
		{
			...serverOptions(requestHeaders),
			cookies: {
				getAll() {
					return cookieStore.getAll();
				},
				setAll(cookiesToSet) {
					try {
						for (const { name, value, options } of cookiesToSet) {
							cookieStore.set(name, value, options);
						}
					} catch {
						// Server Components can't write cookies. proxy.ts refreshes the session instead.
					}
				},
			},
		}
	);
}
