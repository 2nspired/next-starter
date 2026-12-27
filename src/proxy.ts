import type { NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
	return await updateSession(request);
}

export const config = {
	matcher: [
		/*
		 * Everything except files, which anyone may load:
		 * - _next/static and _next/image
		 * - paths with an extension, such as /favicon.ico, /robots.txt and /logo.svg
		 * - generated icons and link previews, and .well-known
		 */
		"/((?!_next/static|_next/image|\\.well-known/|.*\\.\\w+$|(?:.*/)?(?:icon|apple-icon|opengraph-image|twitter-image)(?:[-/]|$)).*)",
	],
};
