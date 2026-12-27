// Tests for the account page's Server Actions. Anyone can call these with any arguments, so each
// one must check the user and the input itself. The real thing runs in e2e/account.test.ts.

import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	requireUser: vi.fn(),
	refresh: vi.fn(),
	updateDisplayName: vi.fn(),
	updateUser: vi.fn(),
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

const changes = [mocks.updateDisplayName, mocks.updateUser, mocks.deleteUser];

function form(values: Record<string, string>) {
	const formData = new FormData();
	for (const [name, value] of Object.entries(values)) formData.set(name, value);
	return formData;
}

const passwords = {
	currentPassword: "old password",
	password: "new password",
	confirmPassword: "new password",
};

describe("account actions", () => {
	beforeEach(() => {
		vi.resetAllMocks();
		mocks.requireUser.mockResolvedValue({ id: "user-1", email: "a@example.com" });
		mocks.updateDisplayName.mockResolvedValue({ success: true, data: {} });
		for (const call of [mocks.updateUser, mocks.signInWithPassword, mocks.signOut]) {
			call.mockResolvedValue({ error: null });
		}
		mocks.deleteUser.mockResolvedValue({ error: null });
		vi.spyOn(console, "error").mockImplementation(() => {});
	});

	it.each([
		["changeName", () => changeName({}, form({ displayName: "Jane" }))],
		["changePassword", () => changePassword({}, form(passwords))],
		["deleteAccount", () => deleteAccount({}, form({ currentPassword: "old password" }))],
	])("%s does nothing for a signed-out visitor", async (_name, call) => {
		// redirect() works by throwing.
		mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT /login"));

		await expect(call()).rejects.toThrow("NEXT_REDIRECT /login");
		for (const change of changes) expect(change).not.toHaveBeenCalled();
	});

	it("saves the name for the signed-in user, whatever the form says", async () => {
		const formData = form({ displayName: "  Jane ", id: "user-2" });

		expect((await changeName({}, formData)).error).toBeUndefined();
		expect(mocks.updateDisplayName).toHaveBeenCalledWith("user-1", "Jane");
		expect(mocks.refresh).toHaveBeenCalled();
	});

	it("removes the name when it is empty", async () => {
		await changeName({}, form({ displayName: "   " }));
		expect(mocks.updateDisplayName).toHaveBeenCalledWith("user-1", null);
	});

	it("refuses a name that is too long, and keeps what was typed", async () => {
		const displayName = "a".repeat(101);

		expect(await changeName({}, form({ displayName }))).toEqual({
			error: "Name is too long.",
			field: "displayName",
			displayName,
		});
		expect(mocks.updateDisplayName).not.toHaveBeenCalled();
	});

	it("never sends passwords back to the browser", async () => {
		mocks.updateUser.mockResolvedValue({ error: { code: "current_password_invalid" } });

		const state = await changePassword({}, form(passwords));
		expect(state.field).toBe("currentPassword");
		expect(JSON.stringify(state)).not.toMatch(/old password|new password/);
	});

	it("does not delete the account when the password is wrong", async () => {
		mocks.signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } });

		const state = await deleteAccount({}, form({ currentPassword: "a wild guess" }));
		expect(state.field).toBe("currentPassword");
		expect(mocks.deleteUser).not.toHaveBeenCalled();
	});

	it("keeps the user signed in when deleting fails", async () => {
		mocks.deleteUser.mockResolvedValue({
			error: { code: "unexpected_failure", message: "secret" },
		});

		const state = await deleteAccount({}, form({ currentPassword: "old password" }));
		expect(state.error).toBe("We could not delete your account. Try again in a minute.");
		expect(mocks.signOut).not.toHaveBeenCalled();
	});

	it("deletes the signed-in user only, then signs out", async () => {
		const formData = form({ currentPassword: "old password", id: "user-2" });

		await expect(deleteAccount({}, formData)).rejects.toThrow("NEXT_REDIRECT /login");
		expect(mocks.deleteUser).toHaveBeenCalledExactlyOnceWith("user-1");
		expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
	});
});
