import type { Metadata } from "next";

import { resetPassword } from "@/app/(auth)/auth/actions";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Choose a password" };

export default function ResetPasswordPage() {
	return (
		<AuthCard title="Choose a password" description="You will use it to sign in from now on">
			<AuthForm
				action={resetPassword}
				fields={[
					{ name: "password", label: "New password", autoComplete: "new-password" },
					{ name: "confirmPassword", label: "Confirm password", autoComplete: "new-password" },
				]}
				submitLabel="Save password"
				pendingLabel="Saving…"
			/>
		</AuthCard>
	);
}
