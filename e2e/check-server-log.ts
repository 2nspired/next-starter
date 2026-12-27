import { readFile } from "node:fs/promises";

export const SERVER_LOG = ".next/e2e-server.log";

/**
 * Fails the run when Next.js reported a rendering problem. These don't break the page a visitor
 * sees, so the tests alone would pass, but they mean the page lost its instant shell or prefetch.
 */
export default async function checkServerLog() {
	const log = await readFile(SERVER_LOG, "utf8");
	const problems = log.split("\n").filter((line) => /Error: Route "/.test(line));
	if (problems.length > 0) {
		throw new Error(`The server logged rendering errors:\n${[...new Set(problems)].join("\n")}`);
	}
}
