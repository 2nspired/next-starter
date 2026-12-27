import { db } from "@/prisma/db";
import type { ServiceResult } from "@/server/services/types/service-result";

async function getUserProfile(userId: string) {
	return db.orm.public.UserProfile.select("id", "email", "displayName", "createdAt")
		.where({ id: userId })
		.first();
}

/** null removes the name. */
async function updateDisplayName(
	userId: string,
	displayName: string | null
): Promise<ServiceResult<{ displayName: string | null }>> {
	try {
		const profile = await db.orm.public.UserProfile.select("displayName")
			.where({ id: userId })
			.updateFirst({ displayName });
		if (profile) return { success: true, data: profile };
		return { success: false, error: { code: "NOT_FOUND", message: "User not found." } };
	} catch (error) {
		console.error("[USER_SERVICE] updateDisplayName error:", error);
		return { success: false, error: { code: "UPDATE_FAILED", message: "Failed to save name." } };
	}
}

export const userService = {
	getUserProfile,
	updateDisplayName,
};
