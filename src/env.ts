import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
	server: {
		NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
		SUPABASE_SECRET_KEY: z.string().min(1),
		DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "Must be a postgresql:// URL."),
	},

	client: {
		NEXT_PUBLIC_SUPABASE_URL: z.url(),
		NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
	},

	runtimeEnv: {
		NODE_ENV: process.env.NODE_ENV,
		SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
		DATABASE_URL: process.env.DATABASE_URL,
		NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
		NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
	},

	skipValidation: !!process.env.SKIP_ENV_VALIDATION || process.env.NODE_ENV === "development",
	emptyStringAsUndefined: true,
});

/** False when `npm run dev` runs without a filled-in .env.local. */
export const isSupabaseConfigured = Boolean(
	env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
);
