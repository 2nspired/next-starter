import { Suspense } from "react";

import type { AuthField } from "@/components/auth/auth-form";
import { getSessionUser } from "@/lib/auth/session";
import { MIN_PASSWORD_LENGTH } from "@/lib/schemas/auth-schemas";

/** The fields for choosing a password. Put <PasswordOwner> in the same form. */
export const newPasswordFields: AuthField[] = [
	{
		name: "password",
		label: "New password",
		type: "password",
		autoComplete: "new-password",
		hint: `At least ${MIN_PASSWORD_LENGTH} characters.`,
		minLength: MIN_PASSWORD_LENGTH,
	},
	{
		name: "confirmPassword",
		label: "Confirm password",
		type: "password",
		autoComplete: "new-password",
	},
];

/** Tells password managers which account the new password is for. Nobody else sees it. */
export function PasswordOwner() {
	return (
		<Suspense>
			<Username />
		</Suspense>
	);
}

async function Username() {
	const user = await getSessionUser();
	return user && <input type="email" autoComplete="username" value={user.email} readOnly hidden />;
}
