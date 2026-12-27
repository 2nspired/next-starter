import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { env, isSupabaseConfigured } from "@/env";
import { serverOptions } from "@/lib/supabase/server-options";

/** Pages a signed-out visitor may open. API routes check the session themselves. */
const PUBLIC_PATHS = ["/login", "/signup", "/auth", "/api"];

function isPublicPath(pathname: string) {
	return (
		pathname === "/" ||
		PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))
	);
}

/**
 * Refreshes the Supabase session and sends signed-out visitors to /login.
 *
 * The redirect is a convenience, not the security boundary. Pages and procedures check the
 * session again next to the data, see src/lib/auth/session.ts.
 */
export async function updateSession(request: NextRequest) {
	let response = NextResponse.next({ request });

	if (!isSupabaseConfigured) return response;

	const supabase = createServerClient(
		env.NEXT_PUBLIC_SUPABASE_URL,
		env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
		{
			...serverOptions(request.headers),
			cookies: {
				getAll() {
					return request.cookies.getAll();
				},
				setAll(cookiesToSet, headers) {
					for (const { name, value } of cookiesToSet) {
						request.cookies.set(name, value);
					}
					response = NextResponse.next({ request });
					for (const { name, value, options } of cookiesToSet) {
						response.cookies.set(name, value, options);
					}
					// Stops a CDN from caching a response that carries someone's session.
					for (const [name, value] of Object.entries(headers)) {
						response.headers.set(name, value);
					}
				},
			},
		}
	);

	// Keep this call right after createServerClient. It verifies the token and refreshes it
	// when it has expired. Without it, users get signed out at random.
	const { data } = await supabase.auth.getClaims();

	if (data?.claims || isPublicPath(request.nextUrl.pathname)) return response;

	// Server Actions post to the page they are on, and the browser can't follow a redirect from here.
	// The action checks the session itself and redirects in a way that works.
	if (request.method !== "GET" && request.method !== "HEAD") return response;

	const loginUrl = request.nextUrl.clone();
	loginUrl.pathname = "/login";
	loginUrl.search = "";
	const redirectResponse = NextResponse.redirect(loginUrl);

	// Carry over cookie changes, such as clearing an expired session.
	for (const cookie of response.cookies.getAll()) {
		redirectResponse.cookies.set(cookie);
	}
	for (const name of ["cache-control", "expires", "pragma"]) {
		const value = response.headers.get(name);
		if (value) redirectResponse.headers.set(name, value);
	}
	return redirectResponse;
}
