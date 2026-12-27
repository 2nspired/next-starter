import type { Metadata } from "next";
import Link from "next/link";

import { signup } from "@/app/(auth)/auth/actions";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Sign up" };

export default function SignupPage() {
	return (
		<AuthCard title="Create an account" description="We will email you a link to choose a password">
			<AuthForm
				action={signup}
				fields={[{ name: "email", label: "Email", autoComplete: "email" }]}
				submitLabel="Sign up"
				pendingLabel="Sending…"
			/>
			<p className="mt-4 text-center text-sm text-muted-foreground">
				Already have an account?{" "}
				<Link href="/login" className="underline underline-offset-4 hover:text-primary">
					Sign in
				</Link>
			</p>
		</AuthCard>
	);
}
