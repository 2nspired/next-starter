import { defaultShouldDehydrateQuery, QueryClient } from "@tanstack/react-query";
import superjson from "superjson";

export const createQueryClient = () =>
	new QueryClient({
		defaultOptions: {
			queries: {
				// Above 0, so the browser doesn't refetch what the server just sent.
				staleTime: 30 * 1000,
			},
			dehydrate: {
				serializeData: superjson.serialize,
				// Also send pending queries, so prefetches stream in without being awaited.
				shouldDehydrateQuery: (query) =>
					defaultShouldDehydrateQuery(query) || query.state.status === "pending",
				// Next.js needs to see its own errors to detect dynamic rendering, and redacts them itself.
				shouldRedactErrors: () => false,
			},
			hydrate: {
				deserializeData: superjson.deserialize,
			},
		},
	});
