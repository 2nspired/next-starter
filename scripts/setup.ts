// Takes a fresh copy to a running app: `npm run setup my-app`. Leave out the name to keep the current
// one, for example in a new worktree or when you join a project. Running it again is safe.
//
// Uses only what comes with Node, because it runs before `npm install`.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

import {
	fillEmptyValues,
	NAMED_FILES,
	type ProjectName,
	parseName,
	renameTemplate,
	TEMPLATE,
	usesLocalSupabase,
	wrongPorts,
} from "./setup-helpers.ts";

const ENV_FILE = ".env.local";

function stop(message: string): never {
	console.error(`\n✖ ${message}`);
	process.exit(1);
}

type RunOptions = {
	env?: Record<string, string | undefined>;
	/** Replaces the general message when the command fails. */
	explain?: () => string | undefined;
};

function run(command: string, { env, explain }: RunOptions = {}) {
	console.log(`\n▸ ${command}`);
	const { status } = spawnSync(command, {
		shell: true,
		stdio: "inherit",
		env: { ...process.env, ...env },
	});
	if (status === 0) return;
	stop(explain?.() ?? `"${command}" failed. Fix the problem above and run setup again.`);
}

function readName(input: string) {
	try {
		return parseName(input);
	} catch (error) {
		return stop((error as Error).message);
	}
}

function rename(name: ProjectName) {
	const { name: current } = JSON.parse(readFileSync("package.json", "utf8")) as { name: string };
	if (current === name.slug) return;
	if (current !== TEMPLATE.slug) stop(`This project is already called "${current}".`);

	for (const file of NAMED_FILES) {
		writeFileSync(file, renameTemplate(readFileSync(file, "utf8"), name));
	}
	console.log(`▸ Renamed to ${name.title}`);
}

/** Two projects can't use the same ports, and Supabase's own message about that is hard to read. */
function explainFailedStart() {
	const label = "com.supabase.cli.project";
	const { stdout } = spawnSync(
		"docker",
		["ps", "--filter", `label=${label}`, "--format", `{{.Label "${label}"}}`],
		{ encoding: "utf8" }
	);
	const config = readFileSync("supabase/config.jsonc", "utf8");
	const current = config.match(/"project_id": "(.+?)"/)?.[1];
	const other = stdout.split("\n").find((project) => project && project !== current);
	if (!other) return;

	return `Supabase didn't start. "${other}" is running too, and probably uses the same ports.
  Stop it and run setup again:

  npx supabase stop --project-id ${other}`;
}

/** Fills in the keys of local Supabase, which must be running. */
function writeKeys(envText: string) {
	const { stdout, status } = spawnSync("npx supabase status -o json", {
		shell: true,
		encoding: "utf8",
	});
	if (status !== 0) stop("Could not read the keys from local Supabase.");

	const keys = JSON.parse(stdout) as { PUBLISHABLE_KEY: string; SECRET_KEY: string };
	const filled = fillEmptyValues(envText, {
		NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: keys.PUBLISHABLE_KEY,
		SUPABASE_SECRET_KEY: keys.SECRET_KEY,
	});
	writeFileSync(ENV_FILE, filled);
	console.log(`\n▸ Settings are in ${ENV_FILE}`);
}

const input = process.argv.slice(2).join(" ");
const name = input ? readName(input) : undefined;

const envText = readFileSync(existsSync(ENV_FILE) ? ENV_FILE : ".env.example", "utf8");
const isLocal = usesLocalSupabase(envText);

// Before anything changes, so a failed start leaves nothing half done.
if (isLocal && spawnSync("docker", ["info"], { stdio: "ignore" }).status !== 0) {
	stop("Docker isn't running. Start it and run setup again.");
}

const wrong = isLocal ? wrongPorts(envText, readFileSync("supabase/config.jsonc", "utf8")) : [];
if (wrong.length > 0) {
	stop(`${wrong.join(", ")} should use the ports from supabase/config.jsonc.
  With other ports, setup could change another project's database.
  Fix them in .env.example, and in ${ENV_FILE} if you have one. Then run setup again.`);
}

if (name) rename(name);
run("npm install --no-audit --no-fund --loglevel=error");
run("npm run skills:sync");

if (isLocal) {
	run("npm run supabase:start", { explain: explainFailedStart });
	writeKeys(envText);
	// Not from the shell: a DIRECT_URL there wins from .env.local, and could be a live database.
	run("npm run db:migrate", { env: { DIRECT_URL: parseEnv(envText).DIRECT_URL } });
} else {
	console.log(`\n▸ ${ENV_FILE} points at a hosted project, so its database is left alone.`);
}

console.log("\n✔ Ready. Start the app with: npm run dev\n");
console.log("  App      http://localhost:3000");
if (isLocal) console.log("  Emails   http://127.0.0.1:54324  (open the sign-up link here)");
