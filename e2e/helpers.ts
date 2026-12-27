import { randomUUID } from "node:crypto";
import { test as base, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const MAILPIT_URL = "http://127.0.0.1:54324";
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

export type TestUser = { id: string; email: string; password: string };

export const admin = createClient(SUPABASE_URL, process.env.SUPABASE_SECRET_KEY ?? "", noSession);

/** A supabase-js client as the browser would have it: limited by grants and row-level security. */
export function createPublicClient() {
	return createClient(
		SUPABASE_URL,
		process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
		noSession
	);
}

export function newCredentials() {
	return { email: `e2e-${randomUUID()}@example.com`, password: `pw-${randomUUID()}` };
}

export async function deleteUserByEmail(email: string) {
	const { data } = await admin.from("user_profile").select("id").eq("email", email).maybeSingle();
	if (data) await admin.auth.admin.deleteUser(data.id);
}

/** Tests get a `createUser` that makes confirmed users and deletes them afterwards. */
export const test = base.extend<{ createUser: () => Promise<TestUser> }>({
	// biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructured first argument
	createUser: async ({}, use) => {
		const ids: string[] = [];
		await use(async () => {
			const credentials = newCredentials();
			const { data, error } = await admin.auth.admin.createUser({
				...credentials,
				email_confirm: true,
				// As if they had chosen it themselves, see confirmEmail() in actions.ts.
				app_metadata: { password_chosen_for: credentials.email },
			});
			if (error) throw error;
			ids.push(data.user.id);
			return { ...credentials, id: data.user.id };
		});
		await Promise.all(ids.map((id) => admin.auth.admin.deleteUser(id)));
	},
});

export async function signIn(page: Page, user: { email: string; password: string }) {
	await page.goto("/login");
	await page.getByLabel("Email").fill(user.email);
	await page.getByLabel("Password", { exact: true }).fill(user.password);
	await page.getByRole("button", { name: "Sign in" }).click();
	await expect(page).toHaveURL("/dashboard");
	await expect(page.getByText(user.email)).toBeVisible();
}

export async function signOut(page: Page) {
	await page.getByRole("button", { name: "Sign out" }).click();
	await expect(page).toHaveURL("/login");
}

/** Ends on the same page for every address, so it doesn't reveal who has an account. */
export async function requestPasswordReset(page: Page, email: string) {
	await page.goto("/auth/forgot");
	await page.getByLabel("Email").fill(email);
	await page.getByRole("button", { name: "Send reset link" }).click();
	await expect(page).toHaveURL("/auth/check-email");
}

/** The emails to `address` with this subject, newest first. */
export async function findEmails(address: string, subject: string) {
	const query = encodeURIComponent(`to:"${address}" subject:"${subject}"`);
	const found = await fetch(`${MAILPIT_URL}/api/v1/search?query=${query}`);
	const { messages } = (await found.json()) as { messages: { ID: string }[] };
	return messages;
}

/** Waits for the newest email to `address` with this subject and returns the link in it. */
export async function getEmailLink(address: string, subject: string) {
	let id = "";
	await expect(async () => {
		id = (await findEmails(address, subject))[0]?.ID ?? "";
		expect(id).not.toBe("");
	}).toPass({ timeout: 10_000 });

	const message = await fetch(`${MAILPIT_URL}/api/v1/message/${id}`);
	const { HTML } = (await message.json()) as { HTML: string };
	const href = HTML.match(/href="([^"]+)"/)?.[1];
	if (!href) throw new Error("No link in the email.");
	return href.replaceAll("&amp;", "&");
}

/** Opens a link from an email. The page asks before it uses the link. */
export async function openEmailLink(page: Page, link: string) {
	await page.goto(link);
	await page
		.getByRole("button", { name: /^(Sign in|Choose a new password|Confirm address)$/ })
		.click();
}

export async function choosePassword(page: Page, password: string) {
	await page.getByLabel("New password").fill(password);
	await page.getByLabel("Confirm password").fill(password);
	await page.getByRole("button", { name: "Save password" }).click();
}

/** The refresh token in the session cookie, as someone with a copy of the cookies would have it. */
export async function readRefreshToken(page: Page) {
	const cookies = (await page.context().cookies()).filter(({ name }) =>
		/-auth-token(\.\d+)?$/.test(name)
	);
	const value = cookies
		.sort((a, b) => a.name.localeCompare(b.name))
		.map((cookie) => cookie.value)
		.join("");
	const session = Buffer.from(value.replace(/^base64-/, ""), "base64url").toString();
	return (JSON.parse(session) as { refresh_token: string }).refresh_token;
}

/** Slows down form submits, to see what the page shows meanwhile. */
export async function delaySubmits(page: Page) {
	await page.route("**/*", async (route) => {
		if (route.request().method() === "POST") await new Promise((done) => setTimeout(done, 500));
		await route.continue();
	});
}

export { expect };
