import Link, { type LinkProps } from "next/link";

import { cn } from "@/lib/utils";

/** A link inside a sentence. */
export function TextLink<T extends string>({ className, ...props }: LinkProps<T>) {
	return (
		<Link className={cn("underline underline-offset-4 hover:text-primary", className)} {...props} />
	);
}
