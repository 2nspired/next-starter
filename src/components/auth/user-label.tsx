import { getCurrentUser } from "@/lib/auth/session";

/** Reads the session, so render it inside <Suspense>. */
export async function UserLabel() {
	const user = await getCurrentUser();
	return (
		<span className="max-w-48 truncate text-sm text-muted-foreground">
			{user.displayName ?? user.email}
		</span>
	);
}
