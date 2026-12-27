import "server-only";

import type { Scalars } from "@prisma/orm-postgres/components/runtime";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";

import { env } from "@/env";
import type { Contract, Models } from "./contract.d";
import contractJson from "./contract.json" with { type: "json" };

function createDb() {
	return postgres({
		contract: contractFromJson<Contract>(contractJson),
		// Without a URL the client still loads and only queries fail, so the app boots before setup.
		...(env.DATABASE_URL ? { url: env.DATABASE_URL } : {}),
		// Vercel runs many copies of the app, and each one keeps its connections. Supabase advises one
		// per copy there, and more only when queries are seen waiting for each other.
		poolOptions: { max: process.env.VERCEL ? 1 : 10 },
	});
}

// Reuse one connection pool across hot reloads in development.
const globalForDb = globalThis as unknown as { db?: ReturnType<typeof createDb> };

/**
 * Connects as the table owner, which bypasses row-level security.
 * Every query on user data must filter by the user's id.
 */
export const db = globalForDb.db ?? createDb();

if (env.NODE_ENV !== "production") globalForDb.db = db;

export type Item = Scalars<Models.public_Item>;
export type UserProfile = Scalars<Models.public_UserProfile>;
