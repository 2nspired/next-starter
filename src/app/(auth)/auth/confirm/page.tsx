import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { confirmEmail } from "@/app/(auth)/auth/actions";
import { AuthCard } from "@/components/auth/auth-card";
import { SubmitButton } from "@/components/submit-button";
import { Skeleton } from "@/components/ui/skeleton";
import { type EmailLink, emailLinkSchema } from "@/lib/schemas/auth-schemas";

export const metadata: Metadata = { title: "Almost there" };

const labels: Record<EmailLink["type"], string> = {
	email: "Sign in",
	invite: "Sign in",
	recovery: "Choose a new password",
	email_change: "Confirm address",
};

async function ConfirmForm({ searchParams }: Pick<PageProps<"/auth/confirm">, "searchParams">) {
	const link = emailLinkSchema.safeParse(await searchParams);
	if (!link.success) redirect("/auth/error?reason=invalid_link");

	return (
		<form action={confirmEmail}>
			<input type="hidden" name="token_hash" value={link.data.token_hash} />
			<input type="hidden" name="type" value={link.data.type} />
			<SubmitButton pendingLabel="One moment…">{labels[link.data.type]}</SubmitButton>
		</form>
	);
}

/**
 * Every link in an email opens this page. It asks first because opening a link must not be enough:
 * email scanners open links too and would use them up, and a link from a stranger could sign you in
 * to their account.
 */
export default function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
	return (
		<AuthCard title="Almost there" description="One more click to use the link from your email">
			<Suspense fallback={<Skeleton className="h-8 w-full" />}>
				<ConfirmForm searchParams={searchParams} />
			</Suspense>
		</AuthCard>
	);
}
