import {
	admin,
	choosePassword,
	createPublicClient,
	delaySubmits,
	deleteUserByEmail,
	expect,
	findEmails,
	getEmailLink,
	newCredentials,
	openEmailLink,
	readRefreshToken,
	requestPasswordReset,
	signIn,
	signOut,
	test,
} from "./helpers";

test("sign up, choose a password, use the app and sign out", async ({ page }) => {
	const { email, password } = newCredentials();

	await page.goto("/signup");
	await page.getByLabel("Email").fill(email);
	await page.getByRole("button", { name: "Sign up" }).click();
	await expect(page).toHaveURL("/auth/check-email");
	// Supabase limits how many emails it sends, and we can't say so without revealing who has an account.
	await expect(page.getByText("Nothing after a few minutes?")).toBeVisible();

	// Not confirmed yet, so there is no way in.
	await page.goto("/dashboard");
	await expect(page).toHaveURL("/login");

	const link = await getEmailLink(email, "Confirm your email");
	await openEmailLink(page, link);
	await expect(page).toHaveURL("/auth/reset");
	await choosePassword(page, password);
	await expect(page).toHaveURL("/dashboard");
	await expect(page.getByText(email)).toBeVisible();

	await page.getByLabel("Item title").fill("Buy milk");
	await page.getByRole("button", { name: "Add" }).click();
	await page.getByRole("button", { name: 'Mark "Buy milk" as done' }).click();
	await expect(page.getByRole("button", { name: 'Mark "Buy milk" as not done' })).toBeVisible();

	// Still there after a reload, so it was saved.
	await page.reload();
	await expect(page.getByRole("button", { name: 'Mark "Buy milk" as not done' })).toBeVisible();
	await page.getByRole("button", { name: 'Delete "Buy milk"' }).click();
	await expect(page.getByText("No items yet")).toBeVisible();

	await signOut(page);
	await page.goto("/dashboard");
	await expect(page).toHaveURL("/login");

	await signIn(page, { email, password });
	await signOut(page);

	// The confirmation link works once.
	await openEmailLink(page, link);
	await expect(page).toHaveURL("/auth/error?reason=invalid_link");
	await expect(page.getByText("This link is invalid or has expired.")).toBeVisible();
	await page.getByRole("link", { name: "reset your password" }).click();
	await expect(page).toHaveURL("/auth/forgot");

	// Choosing the first password isn't a change, so it shouldn't alarm anyone.
	expect(await findEmails(email, "Your password was changed")).toHaveLength(0);

	await deleteUserByEmail(email);
});

test("registering someone else's email first gives no access to their account", async ({
	page,
}) => {
	// Straight to Supabase, because the sign-up page doesn't take a password.
	const attacker = newCredentials();
	await createPublicClient().auth.signUp(attacker);

	// The owner opens the email, but never gets round to choosing a password.
	await openEmailLink(page, await getEmailLink(attacker.email, "Confirm your email"));
	await expect(page).toHaveURL("/auth/reset");

	const { error } = await createPublicClient().auth.signInWithPassword(attacker);
	expect(error?.code).toBe("invalid_credentials");

	// Later they sign up again, and get another chance to choose one.
	await page.context().clearCookies();
	await page.goto("/signup");
	await page.getByLabel("Email").fill(attacker.email);
	await page.getByRole("button", { name: "Sign up" }).click();
	await openEmailLink(page, await getEmailLink(attacker.email, "Your sign-in link"));
	await expect(page).toHaveURL("/auth/reset");
	await choosePassword(page, "the owner's own password");
	await expect(page).toHaveURL("/dashboard");

	await deleteUserByEmail(attacker.email);
});

test("moving an account to someone else's address gives no lasting access to it", async ({
	page,
	createUser,
}) => {
	// Straight to Supabase, because the app has no form for it.
	const attacker = await createUser();
	const { email: victim } = newCredentials();
	const client = createPublicClient();
	await client.auth.signInWithPassword(attacker);
	expect((await client.auth.updateUser({ email: victim })).error).toBeNull();

	// Supabase asks at both addresses. The attacker opens theirs last.
	for (const address of [victim, attacker.email]) {
		await openEmailLink(page, await getEmailLink(address, "Confirm your new email address"));
		await expect(page).toHaveURL("/auth/email-confirmed");
	}
	await page.goto("/dashboard");
	await expect(page).toHaveURL("/login");

	await page.goto("/signup");
	await page.getByLabel("Email").fill(victim);
	await page.getByRole("button", { name: "Sign up" }).click();
	await openEmailLink(page, await getEmailLink(victim, "Your sign-in link"));
	await expect(page).toHaveURL("/auth/reset");

	const { error } = await createPublicClient().auth.signInWithPassword({
		email: victim,
		password: attacker.password,
	});
	expect(error?.code).toBe("invalid_credentials");
});

test("signing up with a known address does not reveal the account", async ({
	page,
	createUser,
}) => {
	const user = await createUser();
	await page.goto("/signup");
	await page.getByLabel("Email").fill(user.email);
	await page.getByRole("button", { name: "Sign up" }).click();
	await expect(page).toHaveURL("/auth/check-email");

	// The owner of the address gets a way in.
	await openEmailLink(page, await getEmailLink(user.email, "Your sign-in link"));
	await expect(page).toHaveURL("/dashboard");

	// Supabase doesn't tell either when asked directly.
	const { error } = await createPublicClient().auth.signUp(user);
	expect(error).toBeNull();
});

test("opening an email link does nothing until the visitor continues", async ({
	page,
	createUser,
}) => {
	const user = await createUser();
	await requestPasswordReset(page, user.email);

	// Email scanners open links too, and someone could send you a link to their own account.
	const link = await getEmailLink(user.email, "Reset your password");
	await page.goto(link);
	await page.goto("/dashboard");
	await expect(page).toHaveURL("/login");

	await page.goto(link);
	await delaySubmits(page);
	await page.getByRole("button", { name: "Choose a new password" }).click();
	await expect(page.getByRole("button", { name: "One moment…" })).toBeDisabled();
	await expect(page).toHaveURL("/auth/reset");
});

test("a wrong password is refused and keeps the email filled in", async ({ page, createUser }) => {
	const user = await createUser();

	await page.goto("/login");
	await page.getByLabel("Email").fill(user.email);
	await page.getByLabel("Password", { exact: true }).fill("wrong password");
	await page.getByRole("button", { name: "Sign in" }).click();

	await expect(page.getByText("Invalid login credentials")).toBeVisible();
	await expect(page.getByLabel("Email")).toHaveValue(user.email);
	await expect(page.getByLabel("Email")).not.toHaveAttribute("aria-invalid");
	await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
	await expect(page).toHaveURL("/login");

	// Next.js keeps visited pages alive, but nobody wants to come back to an old error.
	await page.getByRole("link", { name: "Sign up" }).click();
	await expect(page).toHaveURL("/signup");
	await page.getByRole("link", { name: "Sign in" }).click();
	await expect(page).toHaveURL("/login");
	await expect(page.getByText("Invalid login credentials")).toBeHidden();
});

test("an error points at the field that caused it", async ({ page, createUser }) => {
	await page.goto("/auth/reset");
	await page.getByLabel("New password").fill("a brand new password");
	await page.getByLabel("Confirm password").fill("something else");
	await page.getByRole("button", { name: "Save password" }).click();

	const confirm = page.getByLabel("Confirm password");
	await expect(confirm).toBeFocused();
	await expect(confirm).toHaveAttribute("aria-invalid", "true");
	await expect(confirm).toHaveAccessibleDescription("Passwords do not match.");
	await expect(page.getByLabel("New password")).not.toHaveAttribute("aria-invalid");

	await signIn(page, await createUser());
	await delaySubmits(page);
	const title = page.getByLabel("Item title");
	await title.fill("   ");
	await page.getByRole("button", { name: "Add" }).click();
	await expect(page.getByRole("status", { name: "Loading", exact: true })).toBeVisible();
	await expect(title).toHaveAccessibleDescription(/title/i);
});

test("reset a forgotten password", async ({ page, createUser }) => {
	const user = await createUser();
	const password = "a brand new password";

	// Another device that is signed in, for example an attacker's.
	const otherDevice = createPublicClient();
	const { data: before, error: signInError } = await otherDevice.auth.signInWithPassword(user);
	expect(signInError).toBeNull();
	const refreshToken = before.session?.refresh_token ?? "";

	await requestPasswordReset(page, user.email);

	await openEmailLink(page, await getEmailLink(user.email, "Reset your password"));
	await expect(page).toHaveURL("/auth/reset");
	const linkSession = await readRefreshToken(page);
	await choosePassword(page, password);
	await expect(page).toHaveURL("/dashboard");

	const client = createPublicClient();
	// A copy of the session from the link could set yet another password.
	const copied = await client.auth.refreshSession({ refresh_token: linkSession });
	expect(copied.error?.code).toBe("refresh_token_not_found");
	const old = await client.auth.signInWithPassword(user);
	expect(old.error?.code).toBe("invalid_credentials");
	const fresh = await client.auth.signInWithPassword({ email: user.email, password });
	expect(fresh.error).toBeNull();

	// Changing the password ends the other sessions.
	const refreshed = await otherDevice.auth.refreshSession({ refresh_token: refreshToken });
	expect(refreshed.error).not.toBeNull();

	// The link is used up: from here on it takes the current password.
	await page.goto("/auth/reset");
	await choosePassword(page, "someone else's password");
	await expect(page.getByText("This link has expired.")).toBeVisible();

	// And the owner hears about it.
	await getEmailLink(user.email, "Your password was changed");
});

test("asking for a reset does not reveal whether an account exists", async ({ page }) => {
	await requestPasswordReset(page, newCredentials().email);
});

test("a password can't be reset without a recovery link", async ({ page }) => {
	await page.goto("/auth/reset");
	await choosePassword(page, "a brand new password");
	await expect(page.getByText("This link has expired.")).toBeVisible();
	await page.getByRole("link", { name: "Request a new one" }).click();
	await expect(page).toHaveURL("/auth/forgot");
});

test("a new password says what it needs, and keeps what was typed until it fits", async ({
	page,
}) => {
	await page.goto("/auth/reset");
	const password = page.getByLabel("New password");
	await expect(password).toHaveAccessibleDescription("At least 8 characters.");
	await choosePassword(page, "short");
	await expect(password).toBeFocused();
	await expect(password).toHaveValue("short");
});

test("being signed in is not enough to set a new password", async ({ page, createUser }) => {
	const user = await createUser();
	await signIn(page, user);

	// Someone at an unlocked computer, who doesn't know the current password.
	await page.goto("/auth/reset");
	await choosePassword(page, "a brand new password");
	await expect(page.getByText("This link has expired.")).toBeVisible();

	const { error } = await createPublicClient().auth.signInWithPassword(user);
	expect(error).toBeNull();
});

test("signing out ends this session only", async ({ page, createUser }) => {
	const user = await createUser();
	const otherDevice = createPublicClient();
	await otherDevice.auth.signInWithPassword(user);

	await signIn(page, user);
	await signOut(page);

	expect((await otherDevice.auth.refreshSession()).error).toBeNull();
});

test("the forms work before JavaScript loads", async ({ browser, createUser }) => {
	const user = await createUser();
	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();

	await page.goto("/login");
	await page.getByLabel("Email").fill(user.email);
	await page.getByLabel("Password", { exact: true }).fill(user.password);
	await page.getByRole("button", { name: "Sign in" }).click();
	await expect(page).toHaveURL("/dashboard");

	await page.getByLabel("Item title").fill("Added without JavaScript");
	await page.getByRole("button", { name: "Add" }).click();
	await expect(async () => {
		const { data } = await admin.from("item").select("title").eq("user_id", user.id);
		expect(data).toEqual([{ title: "Added without JavaScript" }]);
	}).toPass({ timeout: 5000 });

	await signOut(page);
	await page.goto("/dashboard");
	await expect(page).toHaveURL("/login");
	await context.close();
});

test("the next user on the same browser never sees the previous user's data", async ({
	page,
	createUser,
}) => {
	const [first, second] = [await createUser(), await createUser()];

	await signIn(page, first);
	await page.getByLabel("Item title").fill("First user's secret");
	await page.getByRole("button", { name: "Add" }).click();
	await expect(page.getByRole("main").getByText("First user's secret")).toBeVisible();
	await signOut(page);

	// Not with the back button either.
	await page.goBack();
	await expect(page).toHaveURL("/login");
	await expect(page.getByText("First user's secret")).toBeHidden();

	await signIn(page, second);
	await expect(page.getByText("No items yet")).toBeVisible();
	await expect(page.getByText(first.email)).toBeHidden();
	await expect(page.getByText("First user's secret")).toBeHidden();
});

test("when a session ends, the next action leads to /login and the next user starts fresh", async ({
	page,
	context,
	createUser,
}) => {
	const [first, second] = [await createUser(), await createUser()];
	await signIn(page, first);
	await page.getByLabel("Item title").fill("First user's draft");
	await context.clearCookies();
	await page.getByRole("button", { name: "Add" }).click();
	await expect(page).toHaveURL("/login");

	// No page load in between, so anything the browser still holds would show up here.
	await page.getByLabel("Email").fill(second.email);
	await page.getByLabel("Password", { exact: true }).fill(second.password);
	await page.getByRole("button", { name: "Sign in" }).click();
	await expect(page.getByText("No items yet")).toBeVisible();
	await expect(page.getByLabel("Item title")).toHaveValue("");
	await expect(page.getByText(first.email)).toBeHidden();
});
