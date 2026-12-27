import type { Metadata } from "next";
import { Suspense } from "react";

import { changeName, changePassword } from "@/app/(main)/account/actions";
import { DeleteAccount } from "@/components/account/delete-account";
import { AuthForm } from "@/components/auth/auth-form";
import { newPasswordFields, PasswordOwner } from "@/components/auth/new-password";
import { TextLink } from "@/components/text-link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { userService } from "@/server/services/user-service";

export const metadata: Metadata = { title: "Account" };

async function NameForm() {
	const user = await requireUser();
	const profile = await userService.getUserProfile(user.id);

	return (
		<AuthForm
			action={changeName}
			fields={[
				{
					name: "displayName",
					label: "Name",
					type: "text",
					autoComplete: "name",
					defaultValue: profile?.displayName ?? "",
					optional: true,
				},
			]}
			submitLabel="Save name"
			pendingLabel="Saving…"
		/>
	);
}

function NameFormSkeleton() {
	return (
		<div className="space-y-5" role="status" aria-label="Loading your name">
			<Skeleton className="h-14" />
			<Skeleton className="h-8" />
		</div>
	);
}

export default function AccountPage() {
	return (
		<div className="mx-auto max-w-2xl space-y-6">
			<div>
				<h1 className="text-3xl font-bold tracking-tight">Account</h1>
				<p className="text-muted-foreground">Your name, your password and your data.</p>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>
						<h2>Your name</h2>
					</CardTitle>
					<CardDescription>Leave it empty to show your email address instead.</CardDescription>
				</CardHeader>
				<CardContent>
					<Suspense fallback={<NameFormSkeleton />}>
						<NameForm />
					</Suspense>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>
						<h2>Password</h2>
					</CardTitle>
					<CardDescription>
						Changing it signs you out on your other devices. Forgot it?{" "}
						<TextLink href="/auth/forgot">Reset it by email</TextLink>.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<AuthForm
						action={changePassword}
						fields={[
							{
								name: "currentPassword",
								label: "Current password",
								type: "password",
								autoComplete: "current-password",
							},
							...newPasswordFields,
						]}
						submitLabel="Change password"
						pendingLabel="Changing…"
					>
						<PasswordOwner />
					</AuthForm>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>
						<h2>Delete account</h2>
					</CardTitle>
					<CardDescription>
						Deletes your account and everything in it. This can&apos;t be undone.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<DeleteAccount />
				</CardContent>
			</Card>
		</div>
	);
}
