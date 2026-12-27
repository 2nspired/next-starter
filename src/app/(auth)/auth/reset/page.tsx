import type { Metadata } from "next";

import { resetPassword } from "@/app/(auth)/auth/actions";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthForm } from "@/components/auth/auth-form";
import { newPasswordFields, PasswordOwner } from "@/components/auth/new-password";
import { TextLink } from "@/components/text-link";

export const metadata: Metadata = { title: "Choose a password" };

export default function ResetPasswordPage() {
	return (
		<AuthCard title="Choose a password" description="You will use it to sign in from now on">
			<AuthForm
				action={resetPassword}
				fields={newPasswordFields}
				submitLabel="Save password"
				pendingLabel="Saving…"
			>
				<PasswordOwner />
			</AuthForm>
			<p className="mt-4 text-center text-sm text-muted-foreground">
				Did the link expire? <TextLink href="/auth/forgot">Request a new one</TextLink>
			</p>
		</AuthCard>
	);
}
