import type { Metadata } from "next";

import { signup } from "@/app/(auth)/auth/actions";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthForm } from "@/components/auth/auth-form";
import { TextLink } from "@/components/text-link";

export const metadata: Metadata = { title: "Sign up" };

export default function SignupPage() {
	return (
		<AuthCard title="Create an account" description="We will email you a link to choose a password">
			<AuthForm
				action={signup}
				fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]}
				submitLabel="Sign up"
				pendingLabel="Sending…"
			/>
			<p className="mt-4 text-center text-sm text-muted-foreground">
				Already have an account? <TextLink href="/login">Sign in</TextLink>
			</p>
		</AuthCard>
	);
}
