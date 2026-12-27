import type { Metadata } from "next";
import { Geist } from "next/font/google";

import { BreakpointIndicator } from "@/components/dev/breakpoint-indicator";
import { ThemeProvider } from "@/components/theme/theme-provider";

import "./globals.css";

const geist = Geist({
	subsets: ["latin"],
	variable: "--font-geist-sans",
});

export const metadata: Metadata = {
	title: {
		template: "%s - Next Starter",
		default: "Next Starter",
	},
	description: "A full-stack Next.js starter template",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
	return (
		<html lang="en" className={`${geist.variable} antialiased`} suppressHydrationWarning>
			<body className="min-h-dvh bg-background">
				<ThemeProvider
					attribute="class"
					defaultTheme="system"
					enableSystem
					disableTransitionOnChange
				>
					{children}
				</ThemeProvider>
				<BreakpointIndicator />
			</body>
		</html>
	);
}
