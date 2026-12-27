import { defineConfig } from "@prisma/orm-postgres/config";
import { config } from "dotenv";
import { definePrismaConfig } from "prisma/config";

// Same files and precedence as Next.js.
config({ path: [".env.local", ".env"], quiet: true });

export default definePrismaConfig({
	// `npm run skills:sync` copies the skills that ship with Prisma for Codex and others, and Claude Code.
	skills: { agents: ["agents", "claude"] },
	orm: defineConfig({
		contract: "./src/prisma/contract.prisma",
		output: "./src/prisma",
		migrations: { dir: "./migrations" },
		// Migrations need a session, so this is the direct connection and not the transaction pooler.
		db: { connection: process.env.DIRECT_URL },
	}),
});
