"use server";

import { randomUUID } from "node:crypto";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { z } from "zod";

import {
	type EmailLink,
	emailLinkSchema,
	emailOnlySchema,
	loginSchema,
	resetPasswordSchema,
} from "@/lib/schemas/auth-schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/types/action-result";

function fail(error: string, formData: FormData, field?: string): FormState {
	return { error, field, values: { email: String(formData.get("email") ?? "") } };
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
		// Too many emails: to this address, which only happens to known ones, or for the whole project.
		// Showing it would reveal the account, so /auth/check-email says what to do for everyone.
		if (error.code !== "over_email_send_rate_limit") {
			return fail("We could not send the email. Try again in a minute.", formData);
		}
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
	if (parsed.data.type === "email_change") return confirmNewAddress(parsed.data);

	const supabase = await createClient();
	const { data, error } = await supabase.auth.verifyOtp(parsed.data);
	if (error || !data.user) {
		console.error("[CONFIRM] Could not verify link:", error?.code, error?.message);
		redirect("/auth/error?reason=invalid_link");
	}

	if (!hasOwnPassword(data.user)) {
		// Anyone can register any address straight through Supabase, with a password they know. Until
		// the real owner has chosen one here, whatever password the account has stops working.
		const password = randomPassword();
		const { error: passwordError } = await createAdminClient().auth.admin.updateUserById(
			data.user.id,
			{ password, app_metadata: { password_chosen_for: false } }
		);
		const failure = passwordError ?? (await signInAgain(supabase, data.user, password));
		if (failure) {
			console.error("[CONFIRM] Could not secure account:", failure.code, failure.message);
			// The address is confirmed now, so that password would start working. This way needs no admin
			// key, but Supabase emails the owner that their password was changed.
			if (passwordError) {
				const { error } = await supabase.auth.updateUser({ password: randomPassword() });
				if (error) console.error("[CONFIRM] Account not secured:", data.user.id, error.code);
			}
			await supabase.auth.signOut({ scope: "local" });
			redirect("/auth/error");
		}
		redirect("/auth/reset");
	}

	redirect(parsed.data.type === "recovery" ? "/auth/reset" : "/dashboard");
}

/**
 * Moves an account to another address, once the links sent to the old and the new one are both used.
 * Signs nobody in: the last link can be the one to the old address, which proves nothing about the
 * new one. This client has no cookies, so whoever is signed in here stays signed in.
 */
async function confirmNewAddress(link: EmailLink) {
	const { auth } = createAdminClient();
	const { error } = await auth.verifyOtp(link);
	if (error) {
		console.error("[CONFIRM] Could not verify link:", error.code, error.message);
		redirect("/auth/error?reason=invalid_link");
	}
	await auth.signOut({ scope: "local" });
	redirect("/auth/email-confirmed");
}

/** Nobody knows this one. The end satisfies projects that require certain characters. */
function randomPassword() {
	return `${randomUUID()}-Aa1`;
}

/**
 * Whether someone who can read email at this address has chosen the password, on /auth/reset. The mark
 * is the address, so it stops counting when the account moves to another one. It is false while the
 * account has a random password, and missing on accounts made outside this app. Knowing the current
 * password proves nothing here. Only the server can write app_metadata.
 */
function hasOwnPassword(user: User) {
	return !!user.email && user.app_metadata.password_chosen_for === user.email;
}

/** A link in an email lets its owner choose a password without the current one, for this long. */
const LINK_MINUTES = 15;

/**
 * With a random password, signing in with a password counts too: only the server knew that one, and
 * confirmEmail() used it right after the link was opened.
 */
async function openedLinkRecently(supabase: SupabaseClient, hasRandomPassword: boolean) {
	const methods = hasRandomPassword ? ["otp", "password"] : ["otp"];
	const { data } = await supabase.auth.getClaims();
	return (data?.claims.amr ?? []).some(
		(entry) =>
			typeof entry !== "string" &&
			methods.includes(entry.method) &&
			Date.now() / 1000 - entry.timestamp < LINK_MINUTES * 60
	);
}

/**
 * Setting a password with the admin key ends every session, including this one. And a session that
 * came from a link could change the password again, which one from a password can't.
 */
async function signInAgain(supabase: SupabaseClient, user: User, password: string) {
	return (await supabase.auth.signInWithPassword({ email: user.email ?? "", password })).error;
}

export async function resetPassword(_state: FormState, formData: FormData): Promise<FormState> {
	const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
	if (!parsed.success) return invalid(parsed.error, formData);
	const { password } = parsed.data;

	const supabase = await createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();
	const hasRandomPassword = user?.app_metadata.password_chosen_for === false;
	// Without the time limit, someone at an unlocked computer could change the password hours later.
	if (!user || !(await openedLinkRecently(supabase, hasRandomPassword))) {
		return fail("This link has expired. Request a new one.", formData);
	}

	// With the admin key Supabase doesn't email a new user that their password was changed.
	const { error } = hasRandomPassword
		? await createAdminClient().auth.admin.updateUserById(user.id, {
				password,
				app_metadata: { password_chosen_for: user.email },
			})
		: await supabase.auth.updateUser({ password });
	if (error) return fail(error.message, formData, "password");

	if (await signInAgain(supabase, user, password)) {
		await supabase.auth.signOut({ scope: "local" });
		redirect("/login");
	}
	// Supabase keeps the session from the link, and a copy of it could still change the password.
	const { error: othersError } = await supabase.auth.signOut({ scope: "others" });
	if (othersError) {
		console.error("[PASSWORD_RESET] Could not end other sessions:", othersError.message);
	}
	redirect("/dashboard");
}
