import { env } from "@/env";

/** Options for the Supabase clients on the server: the one in proxy.ts and the one for everything else. */
export function serverOptions(requestHeaders: Headers) {
	const visitorIp = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();

	return {
		cookieOptions: { secure: env.NODE_ENV === "production" },
		global: { fetch: withVisitorIp(visitorIp) },
	};
}

/**
 * Supabase limits sign-ins per IP address. Without this it sees one address for all visitors, the
 * server's, so anyone could use up the limit for everybody. It needs a switch in the Supabase
 * dashboard and a host that sets x-forwarded-for itself, see docs/deployment.md.
 */
function withVisitorIp(ip: string | undefined): typeof fetch {
	return (input, init) => {
		const url = new URL(input instanceof Request ? input.url : input);
		// Supabase only accepts the address with the secret key. That key skips row-level security,
		// so it must never go along with a data request.
		if (!ip || !url.pathname.startsWith("/auth/v1/")) return fetch(input, init);

		const headers = new Headers(init?.headers);
		headers.set("apikey", env.SUPABASE_SECRET_KEY);
		headers.set("sb-forwarded-for", ip);
		return fetch(input, { ...init, headers });
	};
}
