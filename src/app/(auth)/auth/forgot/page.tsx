import type { Metadata } from "next";

import { requestPasswordReset } from "@/app/(auth)/auth/actions";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthForm } from "@/components/auth/auth-form";
import { TextLink } from "@/components/text-link";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
	return (
		<AuthCard title="Forgot password" description="Enter your email to receive a reset link">
			<AuthForm
				action={requestPasswordReset}
				fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]}
				submitLabel="Send reset link"
				pendingLabel="Sending…"
			/>
			<p className="mt-4 text-center text-sm text-muted-foreground">
				<TextLink href="/login">Back to sign in</TextLink>
			</p>
		</AuthCard>
	);
}
