import type { Metadata } from "next";

import { AuthCard } from "@/components/auth/auth-card";
import { ButtonLink } from "@/components/button-link";

export const metadata: Metadata = { title: "Address confirmed" };

export default function EmailConfirmedPage() {
	return (
		<AuthCard
			title="Address confirmed"
			description="We also sent an email to your other address. The change is complete once you have opened the links in both."
		>
			<div className="flex justify-center">
				<ButtonLink href="/dashboard" variant="outline">
					Continue
				</ButtonLink>
			</div>
		</AuthCard>
	);
}
