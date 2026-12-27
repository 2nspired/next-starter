/**
 * tRPC server setup — context, initialization, procedures.
 *
 * You probably don't need to edit this file unless:
 * 1. You want to modify request context (see Part 1).
 * 2. You want to create a new middleware or type of procedure (see Part 3).
 */
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ZodError, z } from "zod";

import { getSessionUser } from "@/lib/auth/session";
import type { ServiceResult } from "@/server/services/types/service-result";

/**
 * 1. CONTEXT — shared by the HTTP handler and Server Components
 */
export const createTRPCContext = async () => {
	return { session: { user: await getSessionUser() } };
};

/**
 * 2. INITIALIZATION
 */
const t = initTRPC.context<typeof createTRPCContext>().create({
	transformer: superjson,
	errorFormatter({ shape, error }) {
		const zodError = error.cause instanceof ZodError ? error.cause : null;
		// An unexpected error can name the database and its user. unwrap() below throws without a
		// cause, so messages written for users still come through.
		const isUnexpected = error.code === "INTERNAL_SERVER_ERROR" && error.cause !== undefined;

		return {
			...shape,
			message: isUnexpected
				? "Something went wrong. Try again."
				: (zodError?.issues[0]?.message ?? shape.message),
			data: { ...shape.data, zodError: zodError && z.flattenError(zodError) },
		};
	},
});

export const createTRPCRouter = t.router;

/**
 * 3. PROCEDURES
 */

/** Logs timings, and adds a small delay in development so request waterfalls stand out. */
const timingMiddleware = t.middleware(async ({ next, path }) => {
	const start = Date.now();

	if (t._config.isDev) {
		const waitMs = Math.floor(Math.random() * 400) + 100;
		await new Promise((resolve) => setTimeout(resolve, waitMs));
	}

	const result = await next();

	console.log(`[TRPC] ${path} took ${Date.now() - start}ms to execute`);

	return result;
});

/** Public (unauthenticated) procedure */
export const publicProcedure = t.procedure.use(timingMiddleware);

/** Protected (authenticated) procedure — guarantees `ctx.session.user` is not null */
export const protectedProcedure = publicProcedure.use(({ ctx, next }) => {
	const { user } = ctx.session;
	if (!user) {
		throw new TRPCError({ code: "UNAUTHORIZED" });
	}
	return next({ ctx: { session: { user } } });
});

/** Returns a service's data, or throws its error as the matching TRPCError. */
export function unwrap<T>(result: ServiceResult<T>): T {
	if (result.success) return result.data;
	throw new TRPCError({
		code: result.error.code === "NOT_FOUND" ? "NOT_FOUND" : "INTERNAL_SERVER_ERROR",
		message: result.error.message,
	});
}
