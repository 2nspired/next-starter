import type { Metadata } from "next";
import Link from "next/link";

import { login } from "@/app/(auth)/auth/actions";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
	return (
		<AuthCard title="Welcome back" description="Sign in to your account">
			<AuthForm
				action={login}
				fields={[
					{ name: "email", label: "Email", autoComplete: "email" },
					{
						name: "password",
						label: "Password",
						autoComplete: "current-password",
						aside: (
							<Link
								href="/auth/forgot"
								className="text-sm text-muted-foreground underline-offset-4 hover:underline"
							>
								Forgot password?
							</Link>
						),
					},
				]}
				submitLabel="Sign in"
				pendingLabel="Signing in…"
			/>
			<p className="mt-4 text-center text-sm text-muted-foreground">
				Don&apos;t have an account?{" "}
				<Link href="/signup" className="underline underline-offset-4 hover:text-primary">
					Sign up
				</Link>
			</p>
		</AuthCard>
	);
}
