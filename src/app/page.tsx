import { ButtonLink } from "@/components/button-link";

export default function LandingPage() {
	return (
		<div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4">
			<div className="text-center">
				<h1 className="text-4xl font-bold tracking-tight sm:text-6xl">Next Starter</h1>
				<p className="mt-4 text-lg text-muted-foreground">
					Full-stack Next.js template with Supabase, tRPC, and Prisma.
				</p>
			</div>
			<div className="flex gap-3">
				<ButtonLink href="/login">Get started</ButtonLink>
				<ButtonLink href="/signup" variant="outline">
					Sign up
				</ButtonLink>
			</div>
		</div>
	);
}
