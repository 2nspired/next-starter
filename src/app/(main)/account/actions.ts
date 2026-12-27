"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser, type SessionUser } from "@/lib/auth/session";
import { changePasswordSchema, currentPasswordSchema } from "@/lib/schemas/auth-schemas";
import { displayNameSchema } from "@/lib/schemas/user-schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { userService } from "@/server/services/user-service";
import type { FormState } from "@/types/action-result";

// The answers go to the browser, so they never repeat a password.

const WRONG_PASSWORD = {
	error: "This is not your current password.",
	field: "currentPassword",
};

/** Signing in again proves that this is the owner, not someone at an unlocked computer. */
async function checkPassword(
	supabase: SupabaseClient,
	user: SessionUser,
	password: string
): Promise<FormState | undefined> {
	// The email in the session can be up to an hour old, so ask Supabase for the current one.
	const { data } = await supabase.auth.getUser();
	const email = data.user?.email ?? user.email;
	const { error } = await supabase.auth.signInWithPassword({ email, password });
	if (error?.code === "invalid_credentials") return WRONG_PASSWORD;
	if (error) return { error: error.message };
}

export async function changeName(_state: FormState, formData: FormData): Promise<FormState> {
	const user = await requireUser();

	const displayName = String(formData.get("displayName") ?? "");
	const parsed = displayNameSchema.safeParse(displayName);
	if (!parsed.success) {
		return {
			error: parsed.error.issues[0]?.message,
			field: "displayName",
			values: { displayName },
		};
	}

	const result = await userService.updateDisplayName(user.id, parsed.data || null);
	if (!result.success) return { error: result.error.message, values: { displayName } };

	refresh();
	return { done: "Name saved." };
}

export async function changePassword(_state: FormState, formData: FormData): Promise<FormState> {
	const user = await requireUser();

	const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
	if (!parsed.success) {
		const issue = parsed.error.issues[0];
		return { error: issue?.message, field: issue?.path[0]?.toString() };
	}

	const supabase = await createClient();
	const { currentPassword, password } = parsed.data;

	// Checks the current password, and makes the sign-in recent: Supabase refuses a change more than a
	// day after it.
	const refused = await checkPassword(supabase, user, currentPassword);
	if (refused) return refused;

	// Ends the user's other sessions and sends them an email.
	const { error } = await supabase.auth.updateUser({ password, current_password: currentPassword });
	if (error) return { error: error.message, field: "password" };

	return { done: "Password changed. Your other devices are signed out." };
}

export async function deleteAccount(_state: FormState, formData: FormData): Promise<FormState> {
	const user = await requireUser();

	const parsed = currentPasswordSchema.safeParse(Object.fromEntries(formData));
	if (!parsed.success) return WRONG_PASSWORD;

	const supabase = await createClient();
	const refused = await checkPassword(supabase, user, parsed.data.currentPassword);
	if (refused) return refused;

	// The user's profile and everything that belongs to it goes too, see onDelete in contract.prisma.
	// Supabase refuses while the user still owns files in Storage, so delete those first.
	const { error } = await createAdminClient().auth.admin.deleteUser(user.id);
	if (error) {
		console.error("[ACCOUNT] Could not delete user:", error.code, error.message);
		return { error: "We could not delete your account. Try again in a minute." };
	}

	await supabase.auth.signOut({ scope: "local" });
	redirect("/auth/deleted");
}
