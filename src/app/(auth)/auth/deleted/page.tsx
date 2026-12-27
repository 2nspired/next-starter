import type { Metadata } from "next";

import { AuthCard } from "@/components/auth/auth-card";
import { ButtonLink } from "@/components/button-link";

export const metadata: Metadata = { title: "Account deleted" };

export default function AccountDeletedPage() {
	return (
		<AuthCard title="Your account is deleted" description="Everything in it is gone too.">
			<div className="flex justify-center">
				<ButtonLink href="/" variant="outline">
					Go to the start page
				</ButtonLink>
			</div>
		</AuthCard>
	);
}
