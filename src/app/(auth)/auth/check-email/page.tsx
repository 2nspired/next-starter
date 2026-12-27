import type { Metadata } from "next";

import { AuthCard } from "@/components/auth/auth-card";
import { ButtonLink } from "@/components/button-link";

export const metadata: Metadata = { title: "Check your email" };

export default function CheckEmailPage() {
	return (
		<AuthCard
			title="Check your email"
			description="If that address can be used, a link is on its way. Open it to continue."
		>
			<div className="flex justify-center">
				<ButtonLink href="/login" variant="outline">
					Back to sign in
				</ButtonLink>
			</div>
			<p className="mt-4 text-center text-sm text-muted-foreground">
				Nothing after a few minutes? Check your spam folder, or try again later.
			</p>
		</AuthCard>
	);
}
