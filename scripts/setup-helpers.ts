import { parseEnv } from "node:util";

export type ProjectName = { slug: string; title: string };

/** What this template is called. `npm run setup` replaces it once, in the files below. */
export const TEMPLATE: ProjectName = { slug: "next-starter", title: "Next Starter" };

/** Every file with the template's name in it. A test fails when one is missing here. */
export const NAMED_FILES = [
	"package.json",
	"package-lock.json",
	"supabase/config.jsonc",
	"src/app/layout.tsx",
	"src/app/page.tsx",
	"src/app/(main)/layout.tsx",
	"AGENTS.md",
	"README.md",
];

/** Turns "my-app" into "My App", and "Invoice Hub" into "invoice-hub". */
export function parseName(input: string): ProjectName {
	const name = input.trim();
	// It ends up in JSON, in JSX and in the names of Docker containers.
	if (!/^[a-z0-9][a-z0-9 -]{0,39}$/i.test(name)) {
		throw new Error(
			`"${input}" can't be the name. Use letters, numbers, spaces and hyphens, 40 at most.`
		);
	}

	const isTitle = /[A-Z ]/.test(name);
	const words = name.split(/[ -]+/).filter(Boolean);
	return {
		slug: words.join("-").toLowerCase(),
		title: isTitle ? name : words.map((word) => word[0].toUpperCase() + word.slice(1)).join(" "),
	};
}

export function renameTemplate(text: string, { slug, title }: ProjectName) {
	// The quotes keep links to the template's own repository as they are.
	return text.replaceAll(TEMPLATE.title, title).replaceAll(`"${TEMPLATE.slug}"`, `"${slug}"`);
}

/** Fills in the settings that are still empty in the text of an env file. */
export function fillEmptyValues(text: string, values: Record<string, string>) {
	return text.replace(/^(\w+)=(?:""|'')?[ \t]*$/gm, (line, key: string) =>
		values[key] ? `${key}=${values[key]}` : line
	);
}

/**
 * The settings whose port isn't the one in supabase/config.jsonc. They would lead to another project's
 * database, and setup would apply this project's migrations there.
 */
export function wrongPorts(envText: string, config: string) {
	const env = parseEnv(envText);
	const sections = {
		NEXT_PUBLIC_SUPABASE_URL: "api",
		DIRECT_URL: "db",
		DATABASE_URL: "pooler",
	};
	return Object.entries(sections)
		.filter(([key, section]) => {
			const port = config.match(new RegExp(`"${section}": \\{[^}]*?"port": (\\d+)`))?.[1];
			return port !== URL.parse(env[key] ?? "")?.port;
		})
		.map(([key]) => key);
}

/** Whether these settings are for the Supabase on this computer, and not for a hosted project. */
export function usesLocalSupabase(envText: string) {
	const { NEXT_PUBLIC_SUPABASE_URL, DIRECT_URL } = parseEnv(envText);
	return [NEXT_PUBLIC_SUPABASE_URL, DIRECT_URL].every((url) => {
		const host = URL.parse(url ?? "")?.hostname;
		return host === "127.0.0.1" || host === "localhost";
	});
}
