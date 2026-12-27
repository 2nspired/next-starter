import Link from "next/link";
import { Suspense } from "react";

import { LogoutButton } from "@/components/auth/logout-button";
import { UserLabel } from "@/components/auth/user-label";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";

export default function MainLayout({ children }: LayoutProps<"/">) {
	return (
		<div className="flex min-h-dvh flex-col">
			<header className="border-b">
				<div className="container mx-auto flex h-14 items-center justify-between gap-4 px-4">
					<Link href="/dashboard" className="shrink-0 text-lg font-semibold">
						Next Starter
					</Link>
					<div className="flex min-w-0 items-center gap-2">
						<Suspense fallback={<Skeleton className="h-4 w-32" />}>
							<UserLabel />
						</Suspense>
						<LogoutButton />
					</div>
				</div>
			</header>
			<main className="flex-1">
				<div className="container mx-auto px-4 py-6">{children}</div>
			</main>
			<Toaster />
		</div>
	);
}
