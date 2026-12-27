"use client";

import { deleteAccount } from "@/app/(main)/account/actions";
import { AuthForm } from "@/components/auth/auth-form";
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/** Asks for the password in a dialog, so a password manager and one click can't delete an account. */
export function DeleteAccount() {
	return (
		<AlertDialog>
			<AlertDialogTrigger render={<Button variant="destructive" />}>
				Delete account
			</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>Delete your account?</AlertDialogTitle>
					<AlertDialogDescription>
						Everything in it is gone for good. Enter your password to confirm.
					</AlertDialogDescription>
				</AlertDialogHeader>
				<div className="space-y-2">
					<AuthForm
						action={deleteAccount}
						fields={[
							{ name: "currentPassword", label: "Password", autoComplete: "current-password" },
						]}
						submitLabel="Delete account"
						pendingLabel="Deleting…"
						destructive
					/>
					<AlertDialogCancel className="w-full">Cancel</AlertDialogCancel>
				</div>
			</AlertDialogContent>
		</AlertDialog>
	);
}
