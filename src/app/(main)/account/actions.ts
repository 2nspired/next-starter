"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/session";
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

export async function changeName(_state: FormState, formData: FormData): Promise<FormState> {
	const user = await requireUser();

	const displayName = String(formData.get("displayName") ?? "");
	const parsed = displayNameSchema.safeParse(displayName);
	if (!parsed.success) {
		return { error: parsed.error.issues[0]?.message, field: "displayName", displayName };
	}

	const result = await userService.updateDisplayName(user.id, parsed.data || null);
	if (!result.success) return { error: result.error.message, displayName };

	refresh();
	return { done: "Name saved." };
}

export async function changePassword(_state: FormState, formData: FormData): Promise<FormState> {
	await requireUser();

	const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
	if (!parsed.success) {
		const issue = parsed.error.issues[0];
		return { error: issue?.message, field: issue?.path[0]?.toString() };
	}

	// Supabase checks the current password, ends the user's other sessions and sends them an email.
	const supabase = await createClient();
	const { error } = await supabase.auth.updateUser({
		password: parsed.data.password,
		current_password: parsed.data.currentPassword,
	});
	if (error?.code === "current_password_invalid") return WRONG_PASSWORD;
	if (error) return { error: error.message, field: "password" };

	return { done: "Password changed. Your other devices are signed out." };
}

export async function deleteAccount(_state: FormState, formData: FormData): Promise<FormState> {
	const user = await requireUser();

	const parsed = currentPasswordSchema.safeParse(Object.fromEntries(formData));
	if (!parsed.success) return WRONG_PASSWORD;

	// Signing in again proves that this is the owner, not someone at an unlocked computer.
	const supabase = await createClient();
	const { error: signInError } = await supabase.auth.signInWithPassword({
		email: user.email,
		password: parsed.data.currentPassword,
	});
	if (signInError?.code === "invalid_credentials") return WRONG_PASSWORD;
	if (signInError) return { error: signInError.message };

	// The user's profile and everything that belongs to it goes too, see onDelete in contract.prisma.
	// Supabase refuses while the user still owns files in Storage, so delete those first.
	const { error } = await createAdminClient().auth.admin.deleteUser(user.id);
	if (error) {
		console.error("[ACCOUNT] Could not delete user:", error.code, error.message);
		return { error: "We could not delete your account. Try again in a minute." };
	}

	await supabase.auth.signOut({ scope: "local" });
	redirect("/login");
}
