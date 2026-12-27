"use client";

import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTRPCClient, httpBatchStreamLink, loggerLink, routerType } from "@trpc/client";
import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server";
import { createTRPCContext } from "@trpc/tanstack-react-query";
import { useState } from "react";
import superjson from "superjson";

import { getBaseUrl } from "@/lib/get-base-url";
import type { AppRouter } from "@/server/api/root";
import { createQueryClient } from "@/trpc/query-client";

export const { TRPCProvider, useTRPC } = createTRPCContext({ router: routerType<AppRouter>() });

export type RouterInputs = inferRouterInputs<AppRouter>;
export type RouterOutputs = inferRouterOutputs<AppRouter>;

let browserCache: { userId: string; queryClient: QueryClient } | undefined;

function getQueryClient(userId: string) {
	// The server must never share a cache between requests.
	if (typeof window === "undefined") return createQueryClient();

	// Someone else can sign in without a page load, so each user gets their own cache.
	if (browserCache?.userId !== userId) browserCache = { userId, queryClient: createQueryClient() };
	return browserCache.queryClient;
}

/**
 * Wrap the screens that use tRPC in this, and not the whole app: the pages that load their data on
 * the server then don't download it. See docs/architecture.md for an example.
 */
export function TRPCReactProvider({
	userId,
	children,
}: {
	userId: string;
	children: React.ReactNode;
}) {
	const queryClient = getQueryClient(userId);

	useState(() => {
		// "Try again" on the error page renders this again. Forget what failed, or the old error
		// comes straight back without a new request.
		queryClient.removeQueries({ predicate: ({ state }) => state.status === "error" });
	});

	const [trpcClient] = useState(() =>
		createTRPCClient({
			router: routerType<AppRouter>(),
			links: [
				loggerLink({
					enabled: (op) =>
						process.env.NODE_ENV === "development" ||
						(op.direction === "down" && op.result instanceof Error),
				}),
				httpBatchStreamLink({
					transformer: superjson,
					url: `${getBaseUrl()}/api/trpc`,
				}),
			],
		})
	);

	return (
		<QueryClientProvider client={queryClient}>
			<TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
				{children}
			</TRPCProvider>
		</QueryClientProvider>
	);
}
