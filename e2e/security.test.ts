import { admin, createPublicClient, expect, signIn, test } from "./helpers";

test.describe("signed out", () => {
	test("pages redirect to /login", async ({ request }) => {
		const response = await request.get("/dashboard?tab=1", { maxRedirects: 0 });
		expect(response.status()).toBe(307);
		expect(response.headers().location).toBe("/login");
	});

	test("the API answers 401", async ({ request }) => {
		expect((await request.get("/api/trpc/item.list")).status()).toBe(401);
	});

	test("a forged session cookie is worthless", async ({ page, context, request, createUser }) => {
		// The cookie a real sign-in produces, but with a token we signed ourselves.
		const user = await createUser();
		await signIn(page, user);
		const cookie = (await context.cookies()).find(({ name }) => name.endsWith("-auth-token"));
		const session = JSON.parse(
			Buffer.from((cookie?.value ?? "").replace("base64-", ""), "base64url").toString()
		);
		const [header, payload] = session.access_token.split(".");
		session.access_token = `${header}.${payload}.${Buffer.from("forged").toString("base64url")}`;
		const forged = `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
		const headers = { cookie: `${cookie?.name}=${forged}` };

		const response = await request.get("/dashboard", { headers, maxRedirects: 0 });
		expect(response.headers().location).toBe("/login");
		expect((await request.get("/api/trpc/item.list", { headers })).status()).toBe(401);
	});
});

test("a user can't change whether their password counts as their own", async ({ createUser }) => {
	// Without that mark, /auth/reset skips the current password. See resetPassword() in actions.ts.
	const user = await createUser();
	const { data } = await createPublicClient().auth.signInWithPassword(user);
	await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/user`, {
		method: "PUT",
		headers: {
			apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
			authorization: `Bearer ${data.session?.access_token}`,
			"content-type": "application/json",
		},
		body: JSON.stringify({
			app_metadata: { password_chosen_for: false },
			data: { password_chosen_for: false },
		}),
	});

	const { data: stored } = await admin.auth.admin.getUserById(user.id);
	expect(stored.user?.app_metadata.password_chosen_for).toBe(user.email);
});

test("signing out stays on the address the visitor used", async ({ request }) => {
	const response = await request.post("/auth/signout", { maxRedirects: 0 });
	expect(response.status()).toBe(303);
	expect(response.headers().location).toBe("/login");
});

test("link previews and app icons are not sent to /login", async ({ request }) => {
	// Nothing is there yet, so 404. With a redirect they would break once you add them.
	for (const path of ["/opengraph-image", "/icon", "/apple-icon", "/manifest.webmanifest"]) {
		expect((await request.get(path, { maxRedirects: 0 })).status()).toBe(404);
	}
});

test("session cookies only travel over HTTPS and not with other sites' requests", async ({
	page,
	context,
	createUser,
}) => {
	await signIn(page, await createUser());
	const cookies = (await context.cookies()).filter(({ name }) => name.includes("-auth-token"));
	expect(cookies.length).toBeGreaterThan(0);
	for (const cookie of cookies) expect(cookie).toMatchObject({ secure: true, sameSite: "Lax" });
});

test("the error page ignores text from the URL", async ({ page }) => {
	await page.goto("/auth/error?message=Call+555-0100&reason=Call+555-0100");
	await expect(page.getByText("We could not sign you in.").filter({ visible: true })).toBeVisible();
	await expect(page.getByText("555-0100")).toBeHidden();
});

test("security headers are set", async ({ request }) => {
	const headers = (await request.get("/")).headers();
	expect(headers["x-frame-options"]).toBe("DENY");
	expect(headers["x-content-type-options"]).toBe("nosniff");
	expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
});

test.describe("one user can't reach another user's data", () => {
	/** Writes as the server does. */
	async function createItem(userId: string) {
		const { data, error } = await admin
			.from("item")
			.insert({ user_id: userId, title: "Private" })
			.select()
			.single();
		if (error) throw error;
		return data as { id: string; title: string };
	}

	test("through the app's API", async ({ page, createUser }) => {
		const [owner, attacker] = [await createUser(), await createUser()];
		const item = await createItem(owner.id);

		await signIn(page, attacker);
		const call = (procedure: string, json: unknown) =>
			page.request.post(`/api/trpc/${procedure}`, { data: { json } });

		expect((await call("item.delete", { id: item.id })).status()).toBe(404);
		const update = await call("item.update", { id: item.id, data: { title: "Hacked" } });
		expect(update.status()).toBe(404);
		const input = encodeURIComponent(JSON.stringify({ json: { id: item.id } }));
		expect((await page.request.get(`/api/trpc/item.getById?input=${input}`)).status()).toBe(404);
	});

	test("through the Supabase Data API", async ({ createUser }) => {
		const [owner, attacker] = [await createUser(), await createUser()];
		const item = await createItem(owner.id);
		const [ownerClient, attackerClient] = [createPublicClient(), createPublicClient()];
		await ownerClient.auth.signInWithPassword(owner);
		await attackerClient.auth.signInWithPassword(attacker);

		// Everyone reads their own rows only.
		expect((await ownerClient.from("item").select()).data).toHaveLength(1);
		expect((await attackerClient.from("item").select()).data).toEqual([]);
		expect((await attackerClient.from("user_profile").select()).data).toHaveLength(1);

		// Nobody writes, not even their own rows: that would skip the checks on the server.
		const denied = { code: "42501" };
		const own = ownerClient.from("item");
		expect((await own.insert({ user_id: owner.id, title: "" })).error).toMatchObject(denied);
		expect((await own.update({ title: "" }).eq("id", item.id)).error).toMatchObject(denied);
		expect((await own.delete().eq("id", item.id)).error).toMatchObject(denied);
		const profile = ownerClient.from("user_profile").update({ email: "ceo@example.com" });
		expect((await profile.eq("id", owner.id)).error).toMatchObject(denied);

		// Without signing in, the tables are off limits.
		expect((await createPublicClient().from("item").select()).error).toMatchObject(denied);
	});
});
