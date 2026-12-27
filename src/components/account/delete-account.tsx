"use client";

import { useLayoutEffect, useOptimistic, useState } from "react";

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
import type { FormState } from "@/types/action-result";

/** Asks for the password in a dialog, so a password manager and one click can't delete an account. */
export function DeleteAccount() {
	const [open, setOpen] = useState(false);
	// Goes back to false by itself when the action is done.
	const [deleting, setDeleting] = useOptimistic(false);

	// Next.js keeps pages alive after you leave them. Nobody should come back to an open dialog.
	useLayoutEffect(() => () => setOpen(false), []);

	async function action(state: FormState, formData: FormData) {
		setDeleting(true);
		return deleteAccount(state, formData);
	}

	return (
		// Closing the dialog wouldn't stop the deletion, so it stays open until there is an answer.
		<AlertDialog open={open} onOpenChange={(next) => !deleting && setOpen(next)}>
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
				<AuthForm
					action={action}
					fields={[
						{
							name: "currentPassword",
							label: "Password",
							type: "password",
							autoComplete: "current-password",
						},
					]}
					submitLabel="Delete account"
					pendingLabel="Deleting…"
					submitVariant="destructive"
				>
					<AlertDialogCancel className="-mt-3 w-full" disabled={deleting}>
						Cancel
					</AlertDialogCancel>
				</AuthForm>
			</AlertDialogContent>
		</AlertDialog>
	);
}
