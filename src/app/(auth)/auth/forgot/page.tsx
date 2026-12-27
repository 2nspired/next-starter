import type { Metadata } from "next";
import Link from "next/link";

import { requestPasswordReset } from "@/app/(auth)/auth/actions";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
	return (
		<AuthCard title="Forgot password" description="Enter your email to receive a reset link">
			<AuthForm
				action={requestPasswordReset}
				fields={[{ name: "email", label: "Email", autoComplete: "email" }]}
				submitLabel="Send reset link"
				pendingLabel="Sending…"
			/>
			<p className="mt-4 text-center text-sm text-muted-foreground">
				<Link href="/login" className="underline underline-offset-4 hover:text-primary">
					Back to sign in
				</Link>
			</p>
		</AuthCard>
	);
}
