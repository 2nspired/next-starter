"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth/session";
import { createItemSchema } from "@/lib/schemas/item-schemas";
import { itemService } from "@/server/services/item-service";
import type { ActionResult } from "@/types/action-result";

// Anyone can call these with any arguments, not only the page. So each one gets the user itself,
// checks its input, and lets the service check the owner.

const INVALID = { error: "That didn't work. Reload the page and try again." };

export async function addItem(
	_state: ActionResult,
	formData: FormData
): Promise<ActionResult & { title?: string }> {
	const user = await requireUser();

	const title = String(formData.get("title") ?? "");
	const parsed = createItemSchema.safeParse({ title });
	if (!parsed.success) return { error: parsed.error.issues[0]?.message, title };

	const result = await itemService.create(user.id, parsed.data);
	if (!result.success) return { error: result.error.message, title };

	refresh();
	return {};
}

export async function setItemCompleted(id: string, completed: boolean): Promise<ActionResult> {
	const user = await requireUser();

	const parsed = z.object({ id: z.uuid(), completed: z.boolean() }).safeParse({ id, completed });
	if (!parsed.success) return INVALID;

	const result = await itemService.update(user.id, parsed.data.id, {
		completed: parsed.data.completed,
	});
	if (!result.success) return { error: result.error.message };

	refresh();
	return {};
}

export async function deleteItem(id: string): Promise<ActionResult> {
	const user = await requireUser();

	const parsed = z.uuid().safeParse(id);
	if (!parsed.success) return INVALID;

	const result = await itemService.delete(user.id, parsed.data);
	if (!result.success) return { error: result.error.message };

	refresh();
	return {};
}
