"use client";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
	const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

	return (
		<main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
			<h1 className="text-2xl font-bold">Something went wrong</h1>
			<p className="text-muted-foreground">
				An unexpected error occurred.
				{/* Matches the entry in the server logs. */}
				{digest && <span className="block text-sm">Reference: {digest}</span>}
			</p>
			{/* Not <Button>: every page loads this file up front, just in case. */}
			<button
				type="button"
				onClick={() => retry()}
				className="h-8 rounded-lg bg-primary px-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/80"
			>
				Try again
			</button>
		</main>
	);
}
