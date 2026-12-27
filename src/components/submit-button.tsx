"use client";

import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";

/** Submits the form around it, and shows `pendingLabel` until the Server Action is done. */
export function SubmitButton({
	children,
	pendingLabel,
	variant,
}: {
	children: React.ReactNode;
	pendingLabel: string;
	variant?: "default" | "destructive";
}) {
	const { pending } = useFormStatus();
	return (
		<Button type="submit" variant={variant} className="w-full" disabled={pending}>
			{pending ? pendingLabel : children}
		</Button>
	);
}
