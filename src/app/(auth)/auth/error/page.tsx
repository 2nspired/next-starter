import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthCard } from "@/components/auth/auth-card";
import { ButtonLink } from "@/components/button-link";
import { TextLink } from "@/components/text-link";

export const metadata: Metadata = { title: "Sign-in problem" };

const DEFAULT_MESSAGE = "We could not sign you in.";

const INVALID_LINK = (
	<>
		This link is invalid or has expired. To get a new one,{" "}
		<TextLink href="/signup">sign up</TextLink> or{" "}
		<TextLink href="/auth/forgot">reset your password</TextLink>.
	</>
);

// Looked up by key, so a crafted link can't put its own text on this page.
const MESSAGES = new Map<string, React.ReactNode>([
	["invalid_link", INVALID_LINK],
	["sign_out_failed", "We could not sign you out. Go back and try again."],
]);

async function ErrorMessage({ searchParams }: Pick<PageProps<"/auth/error">, "searchParams">) {
	const { reason } = await searchParams;
	return MESSAGES.get(String(reason)) ?? DEFAULT_MESSAGE;
}

export default function AuthErrorPage({ searchParams }: PageProps<"/auth/error">) {
	return (
		<AuthCard
			title="Something went wrong"
			description={
				<Suspense fallback={DEFAULT_MESSAGE}>
					<ErrorMessage searchParams={searchParams} />
				</Suspense>
			}
		>
			<div className="flex justify-center">
				<ButtonLink href="/login">Back to sign in</ButtonLink>
			</div>
		</AuthCard>
	);
}
