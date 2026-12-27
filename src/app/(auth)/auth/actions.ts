"use server";

import { randomUUID } from "node:crypto";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { z } from "zod";

import {
	emailLinkSchema,
	emailOnlySchema,
	loginSchema,
	resetPasswordSchema,
} from "@/lib/schemas/auth-schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/types/action-result";

function fail(error: string, formData: FormData, field?: string): FormState {
	return { error, field, email: String(formData.get("email") ?? "") };
}

function invalid({ issues: [issue] }: z.ZodError, formData: FormData) {
	const field = issue?.path[0]?.toString();
	return fail(issue?.message ?? "Check the form and try again.", formData, field);
}

export async function login(_state: FormState, formData: FormData): Promise<FormState> {
	const parsed = loginSchema.safeParse(Object.fromEntries(formData));
	if (!parsed.success) return invalid(parsed.error, formData);

	const supabase = await createClient();
	const { error } = await supabase.auth.signInWithPassword(parsed.data);
	if (error) {
		// Could be the email too, but that one is still filled in and the password has to be typed again.
		const field = error.code === "invalid_credentials" ? "password" : undefined;
		return fail(error.message, formData, field);
	}

	redirect("/dashboard");
}

/**
 * Asks for an email address only. The password comes after the link in the email is opened: a
 * password chosen before that could belong to someone who registered an address that isn't theirs.
 */
export async function signup(_state: FormState, formData: FormData): Promise<FormState> {
	const parsed = emailOnlySchema.safeParse(Object.fromEntries(formData));
	if (!parsed.success) return invalid(parsed.error, formData);

	// Creates the account, or sends a sign-in link when there is one. The answer is the same either
	// way, so this form can't be used to find out who has an account.
	const supabase = await createClient();
	const { error } = await supabase.auth.signInWithOtp({ email: parsed.data.email });
	if (error) {
		console.error("[SIGN_UP] Could not send email:", error.code, error.message);
		return fail("We could not send the email. Try again in a minute.", formData);
	}

	redirect("/auth/check-email");
}

export async function requestPasswordReset(
	_state: FormState,
	formData: FormData
): Promise<FormState> {
	const parsed = emailOnlySchema.safeParse(Object.fromEntries(formData));
	if (!parsed.success) return invalid(parsed.error, formData);

	const supabase = await createClient();
	const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email);
	// Only a known address can fail here, so showing the error would reveal the account.
	if (error) console.error("[PASSWORD_RESET] Could not send email:", error.code, error.message);

	redirect("/auth/check-email");
}

/** Runs when the visitor continues on /auth/confirm. Signs them in with the link from the email. */
export async function confirmEmail(formData: FormData) {
	const parsed = emailLinkSchema.safeParse(Object.fromEntries(formData));
	if (!parsed.success) redirect("/auth/error?reason=invalid_link");

	const supabase = await createClient();
	const { data, error } = await supabase.auth.verifyOtp(parsed.data);
	if (error || !data.user) {
		console.error("[CONFIRM] Could not verify link:", error?.code, error?.message);
		redirect("/auth/error?reason=invalid_link");
	}

	if (isFirstConfirmation(data.user)) {
		// Anyone can register any address straight through Supabase, with a password they know. Now
		// that the real owner is here, make sure that password stops working.
		const passwordError = await setFirstPassword(supabase, data.user, `${randomUUID()}-Aa1`, true);
		if (passwordError) {
			console.error(
				"[CONFIRM] Could not secure account:",
				passwordError.code,
				passwordError.message
			);
			await supabase.auth.signOut({ scope: "local" });
			redirect("/auth/error");
		}
		redirect("/auth/reset");
	}

	const choosesPassword = parsed.data.type === "recovery" || data.user.app_metadata.needs_password;
	redirect(choosesPassword ? "/auth/reset" : "/dashboard");
}

/** Supabase sets both times in one go when an address is confirmed by opening a link. */
function isFirstConfirmation({ email_confirmed_at, last_sign_in_at }: User) {
	if (!email_confirmed_at || !last_sign_in_at) return true;
	return Math.abs(Date.parse(last_sign_in_at) - Date.parse(email_confirmed_at)) < 5000;
}

/**
 * Sets a password with the admin key, for an account whose owner hasn't chosen one yet. Supabase
 * would otherwise email a new user that their password was changed. `needs_password` marks such an
 * account until the owner has chosen. Only the server can write app_metadata.
 */
async function setFirstPassword(
	supabase: SupabaseClient,
	user: User,
	password: string,
	needsPassword: boolean
) {
	const { error } = await createAdminClient().auth.admin.updateUserById(user.id, {
		password,
		app_metadata: { needs_password: needsPassword || null },
	});
	if (error) return error;

	// That ended every session of this user, including the one from the link they just opened.
	return (await supabase.auth.signInWithPassword({ email: user.email ?? "", password })).error;
}

export async function resetPassword(_state: FormState, formData: FormData): Promise<FormState> {
	const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
	if (!parsed.success) return invalid(parsed.error, formData);

	// The link in the email signs the user in. Without that session there is no password to change.
	// With a session from a normal sign-in, Supabase asks for the current password and refuses.
	const supabase = await createClient();
	const { data } = await supabase.auth.getUser();
	if (!data.user) return fail("This link has expired. Request a new one.", formData);

	const { password } = parsed.data;
	const error = data.user.app_metadata.needs_password
		? await setFirstPassword(supabase, data.user, password, false)
		: (await supabase.auth.updateUser({ password })).error;
	if (error) return fail(error.message, formData);

	redirect("/dashboard");
}
