import { z } from "zod";

const titleSchema = z.string().trim().min(1, "Title is required.").max(200, "Title is too long.");
const descriptionSchema = z.string().max(1000, "Description is too long.");

export const createItemSchema = z.object({
	title: titleSchema,
	description: descriptionSchema.optional(),
});

export const updateItemSchema = z
	.object({
		title: titleSchema,
		description: descriptionSchema,
		completed: z.boolean(),
	})
	.partial()
	.refine((data) => Object.keys(data).length > 0, "Nothing to update.");

export type CreateItemInput = z.infer<typeof createItemSchema>;
export type UpdateItemInput = z.infer<typeof updateItemSchema>;
