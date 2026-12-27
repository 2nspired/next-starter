// @vitest-environment node
import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
	fillEmptyValues,
	NAMED_FILES,
	parseName,
	renameTemplate,
	usesLocalSupabase,
	wrongPorts,
} from "../../scripts/setup-helpers";

describe("the project's name", () => {
	it.each([
		["my-app", { slug: "my-app", title: "My App" }],
		["Invoice Hub", { slug: "invoice-hub", title: "Invoice Hub" }],
		["  crm2 ", { slug: "crm2", title: "Crm2" }],
	])("reads %j", (input, expected) => {
		expect(parseName(input)).toEqual(expected);
	});

	it.each(["", "   ", "--help", 'My "App"', "../app", "<App>", "a".repeat(41)])(
		"refuses %j, which would break a file it goes into",
		(input) => {
			expect(() => parseName(input)).toThrow("Use letters, numbers");
		}
	);

	it("replaces the template's name, but not the link to the template", () => {
		const text = '# Next Starter\n"name": "next-starter"\ngithub.com/someone/next-starter';
		expect(renameTemplate(text, { slug: "my-app", title: "My App" })).toBe(
			'# My App\n"name": "my-app"\ngithub.com/someone/next-starter'
		);
	});

	it("is replaced in every file that has it", () => {
		const files = globSync(["*.{json,jsonc,md,ts}", "{docs,e2e,src,supabase}/**/*.*"], {
			exclude: ["src/__tests__/setup-command.test.ts"],
		});
		expect(files).toContain("package.json");
		const named = files.filter((file) => {
			const text = readFileSync(file, "utf8");
			return renameTemplate(text, { slug: "x", title: "X" }) !== text;
		});
		expect(NAMED_FILES).toEqual(expect.arrayContaining(named));
	});
});

describe("the settings file", () => {
	it("gets values where there are none, and keeps the others", () => {
		const text = '# Keys\nURL=http://127.0.0.1\nEMPTY=\nQUOTED=""\nMINE=abc\n';
		expect(fillEmptyValues(text, { EMPTY: "one", QUOTED: "two", MINE: "three" })).toBe(
			"# Keys\nURL=http://127.0.0.1\nEMPTY=one\nQUOTED=two\nMINE=abc\n"
		);
	});

	it("works as it ships", () => {
		expect(usesLocalSupabase(readFileSync(".env.example", "utf8"))).toBe(true);
	});

	it.each([
		[
			"the API",
			"NEXT_PUBLIC_SUPABASE_URL=https://abc.supabase.co\nDIRECT_URL=postgresql://localhost/a",
		],
		[
			"the database",
			"NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321\nDIRECT_URL=postgresql://u:p@db.abc.supabase.co/a",
		],
		[
			"a lookalike",
			"NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321\nDIRECT_URL=postgresql://u:p@localhost.example.com/a",
		],
		["nothing", ""],
	])("is left alone when %s isn't on this computer", (_, text) => {
		expect(usesLocalSupabase(text)).toBe(false);
	});
});

describe("the ports", () => {
	const envText = readFileSync(".env.example", "utf8");
	const config = readFileSync("supabase/config.jsonc", "utf8");

	it("are the same in .env.example and config.jsonc", () => {
		expect(wrongPorts(envText, config)).toEqual([]);
	});

	it("give away settings that belong to another project's database", () => {
		const moved = config.replace(/"port": \d+/g, '"port": 1');
		expect(wrongPorts(envText, moved)).toEqual([
			"NEXT_PUBLIC_SUPABASE_URL",
			"DIRECT_URL",
			"DATABASE_URL",
		]);
	});
});
