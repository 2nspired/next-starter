// Tests for the sign-in actions, for the cases a browser test can't reach: old links and failures.
// The normal flows run in e2e/auth.test.ts.

import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
	signInWithOtp: vi.fn(),
	verifyOtp: vi.fn(),
	getUser: vi.fn(),
	getClaims: vi.fn(),
	updateUser: vi.fn(),
	signInWithPassword: vi.fn(),
	signOut: vi.fn(),
	updateUserById: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	redirect: (path: string) => {
		throw new Error(`NEXT_REDIRECT ${path}`);
	},
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth }) }));
vi.mock("@/lib/supabase/admin", () => ({
	createAdminClient: () => ({ auth: { ...auth, admin: auth } }),
}));

import { confirmEmail, resetPassword, signup } from "@/app/(auth)/auth/actions";

import { toFormData } from "./form-data";

const link = toFormData({ token_hash: "hash", type: "email" });
const newPassword = toFormData({ password: "new password", confirmPassword: "new password" });
const minutesAgo = (minutes: number) => Math.floor(Date.now() / 1000) - minutes * 60;

/** Signs in a user whose session started this way, this many minutes ago. */
function session(method: "otp" | "password", minutes: number, app_metadata = {}) {
	const user = { id: "user-1", email: "a@example.com", app_metadata };
	auth.getUser.mockResolvedValue({ data: { user } });
	auth.verifyOtp.mockResolvedValue({ data: { user }, error: null });
	auth.getClaims.mockResolvedValue({
		data: { claims: { amr: [{ method, timestamp: minutesAgo(minutes) }] } },
	});
}

const chosen = { password_chosen_for: "a@example.com" };

beforeEach(() => {
	vi.resetAllMocks();
	for (const call of Object.values(auth)) call.mockResolvedValue({ data: {}, error: null });
	vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("signup", () => {
	const email = toFormData({ email: "a@example.com" });

	it("answers the same when Supabase won't send another email yet, which is sooner for known addresses", async () => {
		auth.signInWithOtp.mockResolvedValue({ error: { code: "over_email_send_rate_limit" } });
		await expect(signup({}, email)).rejects.toThrow("NEXT_REDIRECT /auth/check-email");
	});

	it("says so when no email can be sent at all", async () => {
		auth.signInWithOtp.mockResolvedValue({ error: { code: "unexpected_failure" } });
		expect((await signup({}, email)).error).toMatch(/could not send/);
	});
});

describe("confirmEmail", () => {
	it("replaces a password that the owner of the address didn't choose", async () => {
		session("otp", 0);
		await expect(confirmEmail(link)).rejects.toThrow("NEXT_REDIRECT /auth/reset");
		expect(auth.updateUserById).toHaveBeenCalledWith("user-1", {
			password: expect.any(String),
			app_metadata: { password_chosen_for: false },
		});
	});

	it("replaces it another way when that fails, lets nobody in, and tries again with the next link", async () => {
		session("otp", 0);
		auth.updateUserById.mockResolvedValueOnce({ error: { code: "unexpected_failure" } });
		await expect(confirmEmail(link)).rejects.toThrow("NEXT_REDIRECT /auth/error");
		expect(auth.updateUser).toHaveBeenCalledWith({ password: expect.any(String) });
		expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });

		await expect(confirmEmail(link)).rejects.toThrow("NEXT_REDIRECT /auth/reset");
		expect(auth.updateUserById).toHaveBeenCalledTimes(2);
	});

	it("says in the log when neither way worked, because then that password works", async () => {
		session("otp", 0);
		auth.updateUserById.mockResolvedValueOnce({ error: { code: "unexpected_failure" } });
		auth.updateUser.mockResolvedValueOnce({ error: { code: "request_timeout" } });
		await expect(confirmEmail(link)).rejects.toThrow("NEXT_REDIRECT /auth/error");
		expect(console.error).toHaveBeenCalledWith(
			expect.stringContaining("not secured"),
			"user-1",
			"request_timeout"
		);
	});

	it("replaces a password that was chosen when the account had another address", async () => {
		session("otp", 0, { password_chosen_for: "attacker@example.com" });
		await expect(confirmEmail(link)).rejects.toThrow("NEXT_REDIRECT /auth/reset");
		expect(auth.updateUserById).toHaveBeenCalled();
	});

	it("signs nobody in when an account moves to another address", async () => {
		// The link to the old address can come last, so whoever opens it may not own the new one.
		session("otp", 0, { password_chosen_for: "attacker@example.com" });
		const move = toFormData({ token_hash: "hash", type: "email_change" });
		await expect(confirmEmail(move)).rejects.toThrow("NEXT_REDIRECT /auth/email-confirmed");
		expect(auth.updateUserById).not.toHaveBeenCalled();
		expect(auth.signInWithPassword).not.toHaveBeenCalled();
		expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
	});

	it("leaves the owner's own password alone", async () => {
		session("otp", 0, chosen);
		await expect(confirmEmail(link)).rejects.toThrow("NEXT_REDIRECT /dashboard");
		expect(auth.updateUserById).not.toHaveBeenCalled();
	});
});

describe("resetPassword", () => {
	const attempts = [auth.updateUser, auth.updateUserById, auth.signInWithPassword];

	it.each([
		["the link was opened an hour ago", "otp", 60, chosen],
		["the visitor signed in with a password", "password", 0, chosen],
		["the account was made outside this app", "password", 0, {}],
		[
			"it took an hour to choose the first password",
			"password",
			60,
			{ password_chosen_for: false },
		],
	] as const)("is refused when %s", async (_name, method, minutes, metadata) => {
		session(method, minutes, metadata);
		expect((await resetPassword({}, newPassword)).error).toMatch(/link has expired/);
		for (const attempt of attempts) expect(attempt).not.toHaveBeenCalled();
	});

	it("replaces the session from the link, so it can't change the password again", async () => {
		session("otp", 5, chosen);
		await expect(resetPassword({}, newPassword)).rejects.toThrow("NEXT_REDIRECT /dashboard");
		expect(auth.updateUser).toHaveBeenCalledWith({ password: "new password" });
		expect(auth.signInWithPassword).toHaveBeenCalledWith({
			email: "a@example.com",
			password: "new password",
		});
		// The new session has to exist first: this ends all the others.
		expect(auth.signOut).toHaveBeenCalledWith({ scope: "others" });
		expect(auth.signInWithPassword).toHaveBeenCalledBefore(auth.signOut);
	});

	it("marks the first password as chosen by the owner", async () => {
		session("password", 5, { password_chosen_for: false });
		await expect(resetPassword({}, newPassword)).rejects.toThrow("NEXT_REDIRECT /dashboard");
		expect(auth.updateUserById).toHaveBeenCalledWith("user-1", {
			password: "new password",
			app_metadata: chosen,
		});
	});
});
