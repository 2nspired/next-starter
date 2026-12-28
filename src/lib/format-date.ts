// Uses the time zone of the machine it runs on. A server is usually on UTC, so around midnight it can
// show another day than the visitor's own browser would. Add a `timeZone` if that matters.
const dateFormatter = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	year: "numeric",
});

export function formatDate(date: Date | string): string {
	return dateFormatter.format(new Date(date));
}

const dayFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

/**
 * For a date without a time, such as "2026-06-15" from a date field. formatDate() would show the day
 * before to everyone west of London.
 */
export function formatDay(day: string): string {
	return dayFormatter.format(new Date(day));
}

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

const DIVISIONS: { amount: number; name: Intl.RelativeTimeFormatUnit }[] = [
	{ amount: 60, name: "seconds" },
	{ amount: 60, name: "minutes" },
	{ amount: 24, name: "hours" },
	{ amount: 7, name: "days" },
	{ amount: 4.34524, name: "weeks" },
	{ amount: 12, name: "months" },
	{ amount: Number.POSITIVE_INFINITY, name: "years" },
];

/**
 * For example "2 hours ago". This reads the current time, which Next.js doesn't allow while it prepares
 * a page in advance. Call `await io()` from "next/cache" first, or `use(io())` in a Client Component,
 * and wrap the component in <Suspense>.
 */
export function formatRelative(date: Date | string): string {
	let duration = (new Date(date).getTime() - Date.now()) / 1000;

	for (const division of DIVISIONS) {
		if (Math.abs(duration) < division.amount) {
			return rtf.format(Math.round(duration), division.name);
		}
		duration /= division.amount;
	}

	return formatDate(date);
}
