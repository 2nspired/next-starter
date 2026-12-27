# How it works

## Folders

| Path                      | What is in it                                                            |
| ------------------------- | ------------------------------------------------------------------------ |
| `src/app/(auth)/`         | Sign-in, sign-up and password pages, with their Server Actions           |
| `src/app/(main)/`         | Pages for signed-in users                                                |
| `src/components/ui/`      | shadcn/ui components. Yours to edit                                      |
| `src/lib/auth/session.ts` | Finds out who is signed in                                               |
| `src/lib/supabase/`       | Supabase clients for the browser, the server, admin tasks and `proxy.ts` |
| `src/server/services/`    | Business logic and every database query                                  |
| `src/server/api/`         | tRPC procedures                                                          |
| `src/trpc/`               | tRPC setup for the server and the browser                                |
| `src/prisma/`             | The database contract, its generated types and the client                |
| `migrations/`             | Database migrations, made by Prisma                                      |
| `supabase/`               | Settings and email templates for local Supabase                          |
| `scripts/`                | `npm run setup`                                                          |

One of the Supabase clients is there for later, and nothing uses it yet: `client.ts`, for live updates and
file uploads from the browser.

## Sign-in

1. `src/proxy.ts` runs before every page. It refreshes the session cookie and sends signed-out visitors
   to `/login`. This is a convenience and not a security check.
2. Code that reads or changes data starts with `requireUser()`, which verifies the token every time and
   redirects signed-out visitors. tRPC's `protectedProcedure` does the same.
3. The header calls `getCurrentUser()`, which adds the profile. The result may be cached in that user's
   browser, so use it to show things and never to decide about access.

A verified token stays valid until it expires, up to an hour, even after the user signs out elsewhere,
resets their password or is deleted. For something where that matters, such as payments, call
`supabase.auth.getUser()`, which asks Supabase each time.

**Signing up** asks for an email address only. The password comes after the link in the email is opened.
Asking for it earlier would let someone register your address with their password and wait for you to
confirm it.

**Links in emails** open `/auth/confirm`, which shows a button before it uses the link. Email scanners
open links too, and would use them up.

By calling Supabase directly, someone can still register your address with a password they know. So the
first time you open a link, the account gets a random password until you choose your own.
`password_chosen_for` in `app_metadata` holds the address you chose it for, and only the secret key can
change it. Accounts made outside this app don't have it, so they go through the same step, even when their
password was changed on `/account`: knowing a password doesn't prove that the address is yours.

**Changing the email address** has no form yet, but anyone can ask Supabase for it directly. Both addresses
get a link, and `/auth/confirm` handles them without signing anyone in. The old password works until the
next link to the new address is used, and then the account gets a random one again. That way nobody can move
their account to your address and keep access to it.

**Changing the password** happens on `/account` and takes the current one. For 15 minutes after opening a
link from an email, `/auth/reset` does it without. Either way Supabase signs the user out on other devices and
emails them, so they notice when it wasn't them.

**Deleting an account**, also on `/account`, asks for the password again. It deletes the user in Supabase,
and the database deletes their profile and everything that belongs to it. For your own tables that takes a
relation to `UserProfile` with `onDelete: Cascade`, like `Item` has. If you add file uploads, delete the
user's files first: Supabase refuses to delete a user who still owns some.

To add Google or another provider, follow
[Supabase's guide](https://supabase.com/docs/guides/auth/social-login). It needs a new route for the code
that the provider sends back.

## Data

```
Reading    Server Component  →  service  →  Prisma  →  Postgres
Changing   Server Action     →  service  →  Prisma  →  Postgres
tRPC       procedure         →  service  →  Prisma  →  Postgres
```

Whichever way a request comes in, the first step finds the user and validates the input, and the service
checks that the data belongs to that user. That check is in one place, so a new page can't forget it.

Services return a `ServiceResult`: either `{ success: true, data }` or `{ success: false, error }`.
Unexpected errors are logged on the server, and the user sees a general message.

There are two ways into the database, and each has its own protection:

| Way in                                | Protected by                                                           |
| ------------------------------------- | ---------------------------------------------------------------------- |
| Your server code, through Prisma      | The `userId` filter in each service. Row-level security does not apply |
| The Supabase API, open to any browser | Row-level security in `contract.prisma`, and grants in the migration   |

Through the Supabase API, signed-in users can read their own rows and change nothing. The app itself
doesn't use it for tables. If you never plan to, turn it off in the project's Data API settings. The
end-to-end tests use it, so keep it on locally.

### A new table

Give it `@@rls` in `contract.prisma`, and a policy like `item_select_own` if browsers may read it. Then add
its grants to the end of the new migration, import `rawSql` there, and run the file with `node`:

```ts
rawSql({
	id: "supabase.task_grants",
	label: "Limit what the Data API can do with tasks",
	operationClass: "additive",
	target: { id: "postgres" },
	precheck: [],
	execute: [
		{
			description: "browsers read, the server and the tests do the rest",
			sql: `REVOKE ALL ON public.task FROM anon, authenticated;
GRANT SELECT ON public.task TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.task TO service_role`,
		},
	],
	postcheck: [],
}),
```

Leave out the line for `authenticated` when only your server uses the table.

New functions are private too. If a policy or the browser calls one, add
`GRANT EXECUTE ON FUNCTION public.my_function TO authenticated`, and for the admin client `service_role`.
Trigger functions don't need it.

### Profiles

A database trigger creates the `user_profile` row when someone signs up, and updates it when their email
changes. Users who were in Supabase before the first migration get theirs from that migration.

## Rendering

Pages are static unless you say otherwise. The parts that need the user or the database sit inside
`<Suspense>`: the page shows immediately, and those parts stream in.

```tsx
// page.tsx
async function Projects() {
	const user = await requireUser();
	const result = await projectService.list(user.id);
	if (!result.success) throw new Error(result.error.message);
	return <ProjectList projects={result.data} />;
}

export default function Page() {
	return (
		<Suspense fallback={<ProjectListSkeleton />}>
			<Projects />
		</Suspense>
	);
}
```

Changes go through a Server Action that ends with `refresh()`, so the same response brings the new data.
For a change that should show at once, use `useOptimistic`, as in `src/components/items/item-row.tsx`.

With Partial Prefetching, links on the screen fetch the static part of the next page ahead of time, so
the click feels instant. `next dev` doesn't prefetch. To see it, run `npm run build && npm start`.

### Data that is the same for everyone

Data loads fresh each time, which is right for a user's own data. When every visitor sees the same, such
as prices or blog posts, cache it:

```tsx
async function getPrices() {
	"use cache";
	cacheLife("hours");
	cacheTag("prices");

	const result = await priceService.list();
	// Throwing keeps a failed attempt out of the cache. Let it reach error.tsx: a page that catches it
	// is saved with the failure in it.
	if (!result.success) throw new Error(result.error.message);
	return result.data;
}
```

In the Server Action that changes the prices, call `updateTag("prices")` in place of `refresh()`.

- **Never cache a user's own data this way.** Everyone gets the same copy. `getCurrentUser()` uses
  `"use cache: private"`, which stays in that user's browser.
- **The build runs this function too,** to make the page static. So the build has to reach the database.

## Screens that need tRPC

Use tRPC with TanStack Query when a screen has to update by itself, scroll endlessly or share its API
with something else, such as a mobile app. It adds about 30 kB, so wrap only that screen:

```tsx
// page.tsx
async function Feed() {
	const user = await requireUser();
	return (
		<TRPCReactProvider userId={user.id}>
			<Prefetch queries={[trpc.item.list.queryOptions()]}>
				<FeedList />
			</Prefetch>
		</TRPCReactProvider>
	);
}
```

```tsx
// feed-list.tsx
"use client";

export function FeedList() {
	const trpc = useTRPC();
	const { data } = useSuspenseQuery(
		trpc.item.list.queryOptions(undefined, { refetchInterval: 5000 })
	);
	// ...
}
```

Render `<Feed />` inside `<Suspense>` like any other part that loads data.

## Tests

- **Unit tests** (`src/__tests__/`) cover services, Server Actions, validation and tRPC with a fake
  database.
- **End-to-end tests** (`e2e/`) use a production build, a real browser and local Supabase. They cover
  the sign-in flows and the account page, check that one user can't reach another user's data, and check what shows before
  the server answers. The run also fails if Next.js logged a rendering error.

They refuse to run against a hosted project, because they create and delete users.
