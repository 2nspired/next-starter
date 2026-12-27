// Tests for the account page's Server Actions. Anyone can call these with any arguments, so each
// one must check the user and the input itself. The real thing runs in e2e/account.test.ts.

import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	requireUser: vi.fn(),
	refresh: vi.fn(),
	updateDisplayName: vi.fn(),
	getUser: vi.fn(),
	updateUser: vi.fn(),
	updateUserById: vi.fn(),
	signInWithPassword: vi.fn(),
	signOut: vi.fn(),
	deleteUser: vi.fn(),
}));

vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/navigation", () => ({
	redirect: (path: string) => {
		throw new Error(`NEXT_REDIRECT ${path}`);
	},
}));
vi.mock("@/lib/auth/session", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: mocks }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ auth: { admin: mocks } }) }));
vi.mock("@/server/services/user-service", () => ({ userService: mocks }));

import { changeName, changePassword, deleteAccount } from "@/app/(main)/account/actions";

import { toFormData } from "./form-data";

const changes = [mocks.updateDisplayName, mocks.updateUser, mocks.deleteUser];

const passwords = {
	currentPassword: "old password",
	password: "new password",
	confirmPassword: "new password",
};

/** What Supabase has on the signed-in user right now. */
function isUser(user: { email: string; app_metadata: object }) {
	mocks.getUser.mockResolvedValue({ data: { user }, error: null });
	mocks.updateUser.mockResolvedValue({ data: { user }, error: null });
}

describe("account actions", () => {
	beforeEach(() => {
		vi.resetAllMocks();
		mocks.requireUser.mockResolvedValue({ id: "user-1", email: "a@example.com" });
		mocks.updateDisplayName.mockResolvedValue({ success: true, data: {} });
		for (const call of [mocks.updateUserById, mocks.signInWithPassword, mocks.signOut]) {
			call.mockResolvedValue({ error: null });
		}
		isUser({ email: "a@example.com", app_metadata: {} });
		mocks.deleteUser.mockResolvedValue({ error: null });
		vi.spyOn(console, "error").mockImplementation(() => {});
	});

	it.each([
		["changeName", () => changeName({}, toFormData({ displayName: "Jane" }))],
		["changePassword", () => changePassword({}, toFormData(passwords))],
		["deleteAccount", () => deleteAccount({}, toFormData({ currentPassword: "old password" }))],
	])("%s does nothing for a signed-out visitor", async (_name, call) => {
		// redirect() works by throwing.
		mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT /login"));

		await expect(call()).rejects.toThrow("NEXT_REDIRECT /login");
		for (const change of changes) expect(change).not.toHaveBeenCalled();
	});

	it("saves the name for the signed-in user, whatever the form says", async () => {
		const formData = toFormData({ displayName: "  Jane ", id: "user-2" });

		expect((await changeName({}, formData)).error).toBeUndefined();
		expect(mocks.updateDisplayName).toHaveBeenCalledWith("user-1", "Jane");
		expect(mocks.refresh).toHaveBeenCalled();
	});

	it("removes the name when it is empty", async () => {
		await changeName({}, toFormData({ displayName: "   " }));
		expect(mocks.updateDisplayName).toHaveBeenCalledWith("user-1", null);
	});

	it("refuses a name that is too long, and keeps what was typed", async () => {
		const displayName = "a".repeat(101);

		expect(await changeName({}, toFormData({ displayName }))).toEqual({
			error: "Name is too long.",
			field: "displayName",
			values: { displayName },
		});
		expect(mocks.updateDisplayName).not.toHaveBeenCalled();
	});

	it("signs in again first, because Supabase refuses a change more than a day after signing in", async () => {
		expect((await changePassword({}, toFormData(passwords))).done).toMatch(/Password changed/);
		expect(mocks.signInWithPassword).toHaveBeenCalledWith({
			email: "a@example.com",
			password: "old password",
		});
		const [signedIn] = mocks.signInWithPassword.mock.invocationCallOrder;
		expect(signedIn).toBeLessThan(mocks.updateUser.mock.invocationCallOrder[0] ?? 0);
	});

	it("does not change the password when the current one is wrong, and never sends one back", async () => {
		mocks.signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } });

		const state = await changePassword({}, toFormData(passwords));
		expect(state.field).toBe("currentPassword");
		expect(mocks.updateUser).not.toHaveBeenCalled();
		expect(JSON.stringify(state)).not.toMatch(/old password|new password/);
	});

	it("checks the password with the current email, which can be newer than the one in the session", async () => {
		isUser({ email: "new@example.com", app_metadata: {} });

		await changePassword({}, toFormData(passwords));
		expect(mocks.signInWithPassword).toHaveBeenCalledWith({
			email: "new@example.com",
			password: "old password",
		});
	});

	it("does not count as proof that the address is theirs, which takes a link from an email", async () => {
		isUser({ email: "a@example.com", app_metadata: {} });

		expect((await changePassword({}, toFormData(passwords))).done).toMatch(/Password changed/);
		expect(mocks.updateUserById).not.toHaveBeenCalled();
	});

	it("does not delete the account when the password is wrong", async () => {
		mocks.signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } });

		const state = await deleteAccount({}, toFormData({ currentPassword: "a wild guess" }));
		expect(state.field).toBe("currentPassword");
		expect(mocks.deleteUser).not.toHaveBeenCalled();
	});

	it("keeps the user signed in when deleting fails", async () => {
		mocks.deleteUser.mockResolvedValue({
			error: { code: "unexpected_failure", message: "secret" },
		});

		const state = await deleteAccount({}, toFormData({ currentPassword: "old password" }));
		expect(state.error).toBe("We could not delete your account. Try again in a minute.");
		expect(mocks.signOut).not.toHaveBeenCalled();
	});

	it("deletes the signed-in user only, then signs out", async () => {
		const formData = toFormData({ currentPassword: "old password", id: "user-2" });

		await expect(deleteAccount({}, formData)).rejects.toThrow("NEXT_REDIRECT /auth/deleted");
		expect(mocks.deleteUser).toHaveBeenCalledExactlyOnceWith("user-1");
		expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
	});
});
