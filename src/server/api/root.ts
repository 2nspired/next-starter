import { itemRouter } from "@/server/api/routers/item";
import { userRouter } from "@/server/api/routers/user";
import { createTRPCRouter } from "@/server/api/trpc";

export const appRouter = createTRPCRouter({
	item: itemRouter,
	user: userRouter,
});

export type AppRouter = typeof appRouter;
