import { z } from "zod";

import { createItemSchema, updateItemSchema } from "@/lib/schemas/item-schemas";
import { createTRPCRouter, protectedProcedure, unwrap } from "@/server/api/trpc";
import { itemService } from "@/server/services/item-service";

export const itemRouter = createTRPCRouter({
	list: protectedProcedure.query(async ({ ctx }) =>
		unwrap(await itemService.list(ctx.session.user.id))
	),

	getById: protectedProcedure
		.input(z.object({ id: z.uuid() }))
		.query(async ({ ctx, input }) =>
			unwrap(await itemService.getById(ctx.session.user.id, input.id))
		),

	create: protectedProcedure
		.input(createItemSchema)
		.mutation(async ({ ctx, input }) =>
			unwrap(await itemService.create(ctx.session.user.id, input))
		),

	update: protectedProcedure
		.input(z.object({ id: z.uuid(), data: updateItemSchema }))
		.mutation(async ({ ctx, input }) =>
			unwrap(await itemService.update(ctx.session.user.id, input.id, input.data))
		),

	delete: protectedProcedure
		.input(z.object({ id: z.uuid() }))
		.mutation(async ({ ctx, input }) =>
			unwrap(await itemService.delete(ctx.session.user.id, input.id))
		),
});
