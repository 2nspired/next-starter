import { z } from "zod";

export const emailSchema = z
	.string()
	.trim()
	.toLowerCase()
	.min(1, "Email is required.")
	.max(250, "Email is too long.")
	.pipe(z.email("Invalid email."));

/** Keep this in step with supabase/config.jsonc and your hosted project. */
export const MIN_PASSWORD_LENGTH = 8;

export const newPasswordSchema = z
	.string()
	.min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`)
	// bcrypt ignores everything after 72 bytes.
	.refine((value) => new TextEncoder().encode(value).length <= 72, "Password is too long.");

export const loginSchema = z.object({
	email: emailSchema,
	// Only checked for presence, so older passwords keep working when the rules above change.
	password: z.string().min(1, "Password is required."),
});

/** For signing up and for a forgotten password. Both send a link to this address. */
export const emailOnlySchema = z.object({ email: emailSchema });

/** The link in an email, see supabase/templates. */
export const emailLinkSchema = z.object({
	token_hash: z.string().min(1),
	type: z.enum(["email", "recovery", "invite", "email_change"]),
});

export type EmailLink = z.infer<typeof emailLinkSchema>;

export const resetPasswordSchema = z
	.object({ password: newPasswordSchema, confirmPassword: z.string() })
	.refine((data) => data.password === data.confirmPassword, {
		message: "Passwords do not match.",
		path: ["confirmPassword"],
	});

/** Asks for the password again before something only the owner may do. */
export const currentPasswordSchema = z.object({
	currentPassword: z.string().min(1, "Current password is required."),
});

export const changePasswordSchema = resetPasswordSchema.safeExtend(currentPasswordSchema.shape);
