import { fetchRequestHandler } from "@trpc/server/adapters/fetch";

import { appRouter } from "@/server/api/root";
import { createTRPCContext } from "@/server/api/trpc";

const handler = (req: Request) =>
	fetchRequestHandler({
		endpoint: "/api/trpc",
		req,
		router: appRouter,
		createContext: createTRPCContext,
		onError({ path, error }) {
			// The browser gets a general message, so the details have to end up here.
			if (error.code === "INTERNAL_SERVER_ERROR" || process.env.NODE_ENV === "development") {
				console.error(`[TRPC] ${path ?? "unknown procedure"} failed:`, error.cause ?? error);
			}
		},
	});

export { handler as GET, handler as POST };
