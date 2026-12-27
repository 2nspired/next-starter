import type { NextConfig } from "next";

/**
 * Validates environment variables at build time.
 * Development skips validation, so `npm run dev` works before setup.
 * @see src/env.ts for the schema
 */
import { env } from "./src/env";

const securityHeaders = [
	{ key: "X-Content-Type-Options", value: "nosniff" },
	{ key: "X-Frame-Options", value: "DENY" },
	// Browsers ignore this on http, so it does nothing during development.
	{ key: "Strict-Transport-Security", value: "max-age=63072000" },
	{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
	// The parts of a Content Security Policy that are safe for every project. Extend per project.
	{
		key: "Content-Security-Policy",
		value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
	},
];

const nextConfig: NextConfig = {
	cacheComponents: true,
	partialPrefetching: true,
	typedRoutes: true,

	turbopack: {
		rules: {
			"*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
		},
	},

	images: {
		// Only this project's public files. Missing during development before setup.
		remotePatterns: env.NEXT_PUBLIC_SUPABASE_URL
			? [new URL("/storage/v1/object/public/**", env.NEXT_PUBLIC_SUPABASE_URL)]
			: [],
	},

	compiler: {
		// Keep errors and warnings, or production failures leave no trace in the logs.
		removeConsole: process.env.NODE_ENV === "production" && { exclude: ["error", "warn"] },
	},

	experimental: {
		// A new git worktree starts with a copy of the most recent build cache, not with an empty one.
		turbopackSeedCacheFromWorktree: true,

		// Lets the instant() tests in e2e/ run against a production build. Never set it in production.
		exposeTestingApiInProductionBuild: process.env.EXPOSE_TESTING_API === "1",
	},

	async headers() {
		return [{ source: "/(.*)", headers: securityHeaders }];
	},
};

export default nextConfig;
