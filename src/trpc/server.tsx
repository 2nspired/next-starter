import "server-only";

import { noop } from "@tanstack/react-query";
import type { TRPCQueryOptions } from "@trpc/tanstack-react-query";
import { createTRPCOptionsProxy, unstable_createHydrateClient } from "@trpc/tanstack-react-query";
import { io } from "next/cache";
import { cache } from "react";

import { appRouter } from "@/server/api/root";
import { createTRPCContext } from "@/server/api/trpc";
import { createQueryClient } from "@/trpc/query-client";

// One query client per request.
const getQueryClient = cache(createQueryClient);

export const trpc = createTRPCOptionsProxy({
	ctx: createTRPCContext,
	router: appRouter,
	queryClient: getQueryClient,
});

const HydrateQueries = unstable_createHydrateClient(getQueryClient);

/**
 * Starts queries on the server and streams the results to the Client Components inside it.
 * Render it inside <Suspense>, and read the data with useSuspenseQuery.
 */
export async function Prefetch({
	queries,
	children,
}: {
	// biome-ignore lint/suspicious/noExplicitAny: matches any procedure's options, as in the tRPC docs
	queries: ReturnType<TRPCQueryOptions<any>>[];
	children: React.ReactNode;
}) {
	// React Query timestamps every result, which Next.js doesn't allow while it prefetches a page.
	// Waiting for the real request first also avoids running queries nobody asked for yet.
	await io();

	for (const query of queries) {
		// Not awaited, so the page streams. When one fails, the browser tries it again.
		if (query.queryKey[1]?.type === "infinite") {
			void getQueryClient()
				// biome-ignore lint/suspicious/noExplicitAny: the type can't tell the two apart, as in the tRPC docs
				.infiniteQuery(query as any)
				.catch(noop);
		} else {
			void getQueryClient().query(query).catch(noop);
		}
	}
	return <HydrateQueries>{children}</HydrateQueries>;
}

/** Calls procedures directly from Server Components when the result isn't needed on the client. */
export const caller = appRouter.createCaller(createTRPCContext);
