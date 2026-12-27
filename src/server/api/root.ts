import { itemRouter } from "@/server/api/routers/item";
import { createTRPCRouter } from "@/server/api/trpc";

export const appRouter = createTRPCRouter({
	item: itemRouter,
});

export type AppRouter = typeof appRouter;
