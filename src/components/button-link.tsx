import type { VariantProps } from "class-variance-authority";
import Link, { type LinkProps } from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A link that looks like a button. Use this and not <Button>, which screen readers call a button. */
export function ButtonLink<T extends string>({
	variant,
	size,
	className,
	...props
}: LinkProps<T> & VariantProps<typeof buttonVariants>) {
	return <Link className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
