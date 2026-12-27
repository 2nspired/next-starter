# Going live

## 1. Create the Supabase project

Create a project at [supabase.com/dashboard](https://supabase.com/dashboard) and save the database
password.

## 2. Configure sign-in

Hosted projects start with different settings from `supabase/config.jsonc`. Add your project to the end
of that file, so the values that must differ in production are written down:

```jsonc
"remotes": {
	"production": {
		"project_id": "your-project-ref",
		"auth": {
			"site_url": "https://example.com",
			"additional_redirect_urls": ["https://example.com/**"],
			"email": { "max_frequency": "60s" }
		}
	}
}
```

Then compare, and push when the list looks right:

```bash
npx supabase login
npx supabase link --project-ref your-project-ref
npx supabase config diff
npx supabase config push
```

Without that block, a push would set the live site's address to `localhost` and break every email link.

Afterwards, look in the dashboard:

- **Authentication > Emails**: "Confirm sign up", "Magic link", "Reset password" and "Change email address" match
  `supabase/templates/`. If not, paste them in. The app doesn't work with Supabase's own templates. "Password changed", under the
  security emails, is on.
- **Authentication > Emails > SMTP Settings**: add your own email provider. Supabase's built-in one is
  for trying things out and sends very few emails per hour.
- **Authentication > Sign In / Providers > Email**: confirming emails is on, changing a password requires
  the current one, and the email OTP length is 10.
- **Authentication > Rate Limits**: turn on **Enable IP address forwarding**. Supabase limits sign-ins per
  address, and without this it sees your server as one single visitor. Anyone could then use up the limit
  and stop everybody from signing in.

IP forwarding needs a host that sets the `x-forwarded-for` header itself, as Vercel does. If yours passes
on whatever the visitor sent, visitors can fake their address.

## 3. Create the tables

In the dashboard, click **Connect** and copy the **session pooler** string, which uses port 5432. Then:

```bash
DIRECT_URL="postgresql://...?sslmode=require&uselibpqcompat=true" npm run db:migrate
```

Add that ending to both connection strings. Without it, the connection is not encrypted.

Run this again whenever there are new migrations, before you deploy the code that needs them.

## 4. Deploy to Vercel

Import the repository and add these environment variables:

| Variable                               | Value                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Project Settings > API Keys                                                     |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The same page, starts with `sb_publishable_`                                    |
| `SUPABASE_SECRET_KEY`                  | The same page, starts with `sb_secret_`. Mark it as sensitive                   |
| `DATABASE_URL`                         | **Connect**, the **transaction pooler** string, port 6543, with the same ending |

The build stops if one is missing. Give previews their own Supabase project, or they change live data.
Links in emails open that project's `site_url`, not the preview that sent them.

Don't use Prisma's `db.prepare()` with the transaction pooler: it doesn't support prepared statements.
Every other query works.

The app doesn't need `DIRECT_URL`. Don't set `EXPOSE_TESTING_API`: it is for the tests.

## Checklist

- [ ] Sign up, choose a password, reset it, change it, and delete the account on the live site.
- [ ] **Advisors** in the Supabase dashboard shows no security warnings.
- [ ] Emails come from your own provider.
- [ ] [CAPTCHA](https://supabase.com/docs/guides/auth/auth-captcha) is on, if anyone can sign up. It stops
      bots that call Supabase directly. The app's own forms skip it, because the server uses the secret
      key. To protect those too, add the widget and check its answer in the Server Action.
- [ ] Backups cover what you can't afford to lose. The Free plan has no downloadable backups, and may
      pause a project that isn't used.
- [ ] `npm audit` shows nothing serious.
- [ ] You have read Supabase's [production checklist](https://supabase.com/docs/guides/deployment/going-into-prod).

The security headers in `next.config.ts` include a small Content Security Policy that is safe for any
project. Once you know which other sites yours loads from, make it stricter with the
[Next.js guide](https://nextjs.org/docs/app/guides/content-security-policy).

## Let an agent use the hosted project

`.mcp.json` points at local Supabase on purpose: an agent that reads live data can be tricked by text
inside it. If you do need it, limit it to one project and to reading:

```
https://mcp.supabase.com/mcp?project_ref=your-project-ref&read_only=true
```
