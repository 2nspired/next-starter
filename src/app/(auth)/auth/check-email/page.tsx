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
		</AuthCard>
	);
}
