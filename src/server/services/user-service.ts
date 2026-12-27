import { db } from "@/prisma/db";

async function getUserProfile(userId: string) {
	return db.orm.public.UserProfile.select("id", "email", "displayName", "createdAt")
		.where({ id: userId })
		.first();
}

export const userService = {
	getUserProfile,
};
