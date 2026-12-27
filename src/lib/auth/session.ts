import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { isSupabaseConfigured } from "@/env";
import { createClient } from "@/lib/supabase/server";
import { userService } from "@/server/services/user-service";

export type SessionUser = { id: string; email: string };

/** What the UI may know about the signed-in user. This reaches the browser, so keep it small. */
export type CurrentUser = SessionUser & { displayName: string | null };

/**
 * The signed-in user from a verified token, or null. This is the check that protects data.
 * Route Handlers call it directly. Pages and Server Actions use requireUser() below, and tRPC's
 * protectedProcedure already does this.
 *
 * Never use supabase.auth.getSession() for this. It trusts the cookie without verifying it.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
	if (!isSupabaseConfigured) return null;

	const supabase = await createClient();
	const { data } = await supabase.auth.getClaims();
	if (!data?.claims) return null;

	return { id: data.claims.sub, email: data.claims.email ?? "" };
});

/**
 * The signed-in user for code that reads or changes data. Sends signed-out visitors to /login.
 * Call it first in every Server Action, and in every component that loads a user's data.
 */
export async function requireUser(): Promise<SessionUser> {
	const user = await getSessionUser();
	if (!user) redirect("/login");
	return user;
}

/**
 * The signed-in user with their profile, for showing who is signed in. Never decide about data
 * with it: the result may be a few minutes old. Call it inside <Suspense>, because it reads cookies.
 *
 * The private cache lives in the user's browser only and lets Next.js prefetch signed-in UI.
 */
export async function getCurrentUser(): Promise<CurrentUser> {
	"use cache: private";

	const user = await getSessionUser();
	if (!user) redirect("/login");

	const profile = await userService.getUserProfile(user.id);
	if (!profile) redirect("/login");

	return { id: profile.id, email: profile.email, displayName: profile.displayName };
}
