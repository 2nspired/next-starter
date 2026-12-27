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
	variant?: React.ComponentProps<typeof Button>["variant"];
}) {
	const { pending } = useFormStatus();
	return (
		// focusableWhenDisabled, or keyboard users lose their place in the page while it saves.
		<Button
			type="submit"
			variant={variant}
			className="w-full"
			disabled={pending}
			focusableWhenDisabled
		>
			{pending ? pendingLabel : children}
		</Button>
	);
}
