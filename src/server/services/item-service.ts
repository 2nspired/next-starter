import type { CreateItemInput, UpdateItemInput } from "@/lib/schemas/item-schemas";
import { db, type Item } from "@/prisma/db";
import type { ServiceResult } from "@/server/services/types/service-result";

// Every query filters by userId: Prisma bypasses row-level security, so this is the access check.

const NOT_FOUND = {
	success: false,
	error: { code: "NOT_FOUND", message: "Item not found." },
} as const;

async function list(userId: string): Promise<ServiceResult<Item[]>> {
	try {
		const items = await db.orm.public.Item.where({ userId })
			.orderBy((item) => item.createdAt.desc())
			.all();
		return { success: true, data: items };
	} catch (error) {
		console.error("[ITEM_SERVICE] list error:", error);
		return { success: false, error: { code: "LIST_FAILED", message: "Failed to fetch items." } };
	}
}

async function getById(userId: string, itemId: string): Promise<ServiceResult<Item>> {
	try {
		const item = await db.orm.public.Item.where({ id: itemId, userId }).first();
		return item ? { success: true, data: item } : NOT_FOUND;
	} catch (error) {
		console.error("[ITEM_SERVICE] getById error:", error);
		return { success: false, error: { code: "GET_FAILED", message: "Failed to fetch item." } };
	}
}

async function create(userId: string, data: CreateItemInput): Promise<ServiceResult<Item>> {
	try {
		const item = await db.orm.public.Item.create({ ...data, userId });
		return { success: true, data: item };
	} catch (error) {
		console.error("[ITEM_SERVICE] create error:", error);
		return { success: false, error: { code: "CREATE_FAILED", message: "Failed to create item." } };
	}
}

async function update(
	userId: string,
	itemId: string,
	data: UpdateItemInput
): Promise<ServiceResult<Item>> {
	try {
		const item = await db.orm.public.Item.where({ id: itemId, userId }).updateFirst(data);
		return item ? { success: true, data: item } : NOT_FOUND;
	} catch (error) {
		console.error("[ITEM_SERVICE] update error:", error);
		return { success: false, error: { code: "UPDATE_FAILED", message: "Failed to update item." } };
	}
}

async function deleteItem(userId: string, itemId: string): Promise<ServiceResult<Item>> {
	try {
		const item = await db.orm.public.Item.where({ id: itemId, userId }).deleteFirst();
		return item ? { success: true, data: item } : NOT_FOUND;
	} catch (error) {
		console.error("[ITEM_SERVICE] delete error:", error);
		return { success: false, error: { code: "DELETE_FAILED", message: "Failed to delete item." } };
	}
}

export const itemService = {
	list,
	getById,
	create,
	update,
	delete: deleteItem,
};
