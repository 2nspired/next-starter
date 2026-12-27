import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Shared frame for the sign-in, sign-up and password pages. */
export function AuthCard({
	title,
	description,
	children,
}: {
	title: string;
	description: React.ReactNode;
	children: React.ReactNode;
}) {
	return (
		<Card className="w-full max-w-md">
			<CardHeader className="text-center">
				<CardTitle className="text-2xl">
					<h1>{title}</h1>
				</CardTitle>
				<CardDescription>{description}</CardDescription>
			</CardHeader>
			<CardContent>{children}</CardContent>
		</Card>
	);
}
