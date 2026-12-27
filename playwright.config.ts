import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";

import { SERVER_LOG } from "./e2e/check-server-log";

config({ path: [".env.local", ".env"], quiet: true });

// The tests create and delete users, so they refuse to run against a hosted project.
const { hostname } = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://missing");
if (!["127.0.0.1", "localhost"].includes(hostname)) {
	throw new Error("End-to-end tests need local Supabase. Run `npm run supabase:start` first.");
}

const baseURL = "http://localhost:3000";

export default defineConfig({
	testDir: "./e2e",
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: "list",
	globalTeardown: "./e2e/check-server-log.ts",
	use: { baseURL, trace: "retain-on-failure" },
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: {
		// A production build, because `next dev` doesn't prefetch.
		command: `npm run build && npm run start 2>&1 | tee ${SERVER_LOG}`,
		env: { EXPOSE_TESTING_API: "1" },
		url: baseURL,
		timeout: 120_000,
		// Never test whatever happens to be on the port already, such as an older build.
		reuseExistingServer: false,
	},
});
