import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllEnvs());

it.each(["Pacific/Honolulu", "UTC", "Pacific/Auckland"])(
	"shows a calendar date as the same day in %s",
	async (timeZone) => {
		// The formatters read the time zone when the module loads.
		vi.stubEnv("TZ", timeZone);
		vi.resetModules();
		const { formatDay } = await import("@/lib/format-date");

		expect(formatDay("2026-06-15")).toBe("Jun 15, 2026");
	}
);
