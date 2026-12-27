import Link from "next/link";

import { getCurrentUser } from "@/lib/auth/session";

/** Links to the account page. Reads the session, so render it inside <Suspense>. */
export async function UserLabel() {
	const user = await getCurrentUser();
	return (
		<Link
			href="/account"
			className="max-w-48 truncate text-sm text-muted-foreground underline-offset-4 hover:underline"
		>
			{user.displayName ?? user.email}
		</Link>
	);
}
