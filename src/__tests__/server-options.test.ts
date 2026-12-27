import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/env", () => ({ env: { NODE_ENV: "production", SUPABASE_SECRET_KEY: "sb_secret_x" } }));

import { serverOptions } from "@/lib/supabase/server-options";

afterEach(() => vi.unstubAllGlobals());

async function send(path: string, requestHeaders: Record<string, string>) {
	const fetchMock = vi.fn();
	vi.stubGlobal("fetch", fetchMock);
	await serverOptions(new Headers(requestHeaders)).global.fetch(`https://x.supabase.co${path}`, {
		headers: { apikey: "sb_publishable_x", authorization: "Bearer user-token" },
	});
	return new Headers(fetchMock.mock.calls[0]?.[1].headers);
}

it("tells Supabase Auth who the visitor is, so one visitor can't use up everyone's sign-ins", async () => {
	const headers = await send("/auth/v1/token", { "x-forwarded-for": "203.0.113.7, 10.0.0.1" });

	expect(headers.get("sb-forwarded-for")).toBe("203.0.113.7");
	// Supabase only believes the address when it comes with the secret key.
	expect(headers.get("apikey")).toBe("sb_secret_x");
	expect(headers.get("authorization")).toBe("Bearer user-token");
});

it("never sends the secret key with a data request, because it skips row-level security", async () => {
	const headers = await send("/rest/v1/any_table", { "x-forwarded-for": "203.0.113.7" });

	expect(headers.get("apikey")).toBe("sb_publishable_x");
	expect(headers.has("sb-forwarded-for")).toBe(false);
});

it("changes nothing when the host doesn't say who the visitor is", async () => {
	expect((await send("/auth/v1/token", {})).get("apikey")).toBe("sb_publishable_x");
});
