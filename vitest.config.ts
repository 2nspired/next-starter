import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
	plugins: [react()],
	test: {
		environment: "jsdom",
		globals: true,
		setupFiles: ["./src/__tests__/setup.ts"],
		include: ["src/**/*.test.{ts,tsx}"],
		env: { SKIP_ENV_VALIDATION: "1" },
	},
	resolve: {
		alias: {
			"@": path("./src"),
			// "server-only" throws outside a React Server Components build.
			"server-only": path("./src/__tests__/server-only.ts"),
		},
	},
});
