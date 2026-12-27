import {
	admin,
	createPublicClient,
	delaySubmits,
	expect,
	getEmailLink,
	signIn,
	test,
} from "./helpers";

test("change the name shown in the header", async ({ page, createUser }) => {
	const user = await createUser();
	await signIn(page, user);
	const header = page.getByRole("banner");

	await header.getByRole("link", { name: user.email }).click();
	await expect(page).toHaveURL("/account");
	await page.getByLabel("Name", { exact: true }).fill("  Jane Doe ");
	await page.getByRole("button", { name: "Save name" }).click();
	await expect(page.getByText("Name saved.")).toBeVisible();
	await expect(page.getByRole("button", { name: "Save name" })).toBeFocused();
	await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Jane Doe");
	await expect(header.getByText("Jane Doe")).toBeVisible();

	// On pages the browser already had, and after a reload.
	await header.locator('a[href="/dashboard"]').click();
	await expect(page).toHaveURL("/dashboard");
	await expect(header.getByText("Jane Doe")).toBeVisible();
	await page.reload();
	await expect(header.getByText("Jane Doe")).toBeVisible();

	// Without a name the email is back, and so is a form without old messages.
	await header.getByRole("link", { name: "Jane Doe" }).click();
	await expect(page.getByText("Name saved.")).toBeHidden();
	await page.getByLabel("Name", { exact: true }).fill("");
	await page.getByRole("button", { name: "Save name" }).click();
	await expect(header.getByText(user.email)).toBeVisible();
});

test("change the password", async ({ page, createUser }) => {
	const user = await createUser();
	const password = "a brand new password";
	const otherDevice = createPublicClient();
	await otherDevice.auth.signInWithPassword(user);

	await signIn(page, user);
	await page.goto("/account");
	const current = page.getByLabel("Current password");
	// Tells password managers which account the new password is for.
	await expect(page.locator('input[autocomplete="username"]').first()).toHaveValue(user.email);
	const fill = async (currentPassword: string) => {
		await current.fill(currentPassword);
		await page.getByLabel("New password").fill(password);
		await page.getByLabel("Confirm password").fill(password);
		await page.getByRole("button", { name: "Change password" }).click();
	};

	// Someone at an unlocked computer, who doesn't know the current password.
	await fill("a wild guess");
	await expect(current).toBeFocused();
	await expect(current).toHaveAccessibleDescription("This is not your current password.");
	expect((await createPublicClient().auth.signInWithPassword(user)).error).toBeNull();

	await fill(user.password);
	await expect(page.getByText("Password changed.")).toBeVisible();
	await expect(current).toHaveValue("");

	// Still signed in here, signed out elsewhere, and the owner hears about it.
	await page.reload();
	await expect(page.getByRole("banner").getByText(user.email)).toBeVisible();
	expect((await otherDevice.auth.refreshSession()).error).not.toBeNull();
	await getEmailLink(user.email, "Your password was changed");

	const client = createPublicClient();
	expect((await client.auth.signInWithPassword(user)).error?.code).toBe("invalid_credentials");
	expect((await client.auth.signInWithPassword({ ...user, password })).error).toBeNull();
});

test("delete the account", async ({ page, createUser }) => {
	const [user, bystander] = [await createUser(), await createUser()];
	await admin.from("item").insert({ user_id: bystander.id, title: "Not yours" });
	const countOf = async (table: "item" | "user_profile", column: string, id: string) =>
		(await admin.from(table).select().eq(column, id)).data?.length;

	await signIn(page, user);
	await page.getByLabel("Item title").fill("My secret");
	await page.getByRole("button", { name: "Add" }).click();
	await expect(page.getByRole("main").getByText("My secret")).toBeVisible();
	await page.getByRole("banner").getByRole("link", { name: user.email }).click();

	await page.getByRole("button", { name: "Delete account" }).click();
	const dialog = page.getByRole("alertdialog");
	const password = dialog.getByLabel("Password");
	await expect(password).toBeFocused();
	await password.fill("a wild guess");
	await dialog.getByRole("button", { name: "Delete account" }).click();
	await expect(password).toHaveAccessibleDescription("This is not your current password.");
	expect(await countOf("user_profile", "id", user.id)).toBe(1);

	// Changing your mind leaves everything as it was.
	await dialog.getByRole("button", { name: "Cancel" }).click();
	await expect(dialog).toBeHidden();
	await page.getByRole("button", { name: "Delete account" }).click();
	await expect(dialog.getByText("This is not your current password.")).toBeHidden();

	// Leaving the page closes the dialog too.
	await page.goBack();
	await expect(page).toHaveURL("/dashboard");
	await page.goForward();
	await expect(page).toHaveURL("/account");
	await expect(dialog).toBeHidden();
	await page.getByRole("button", { name: "Delete account" }).click();

	// Once it has started there is no way back, so nothing may look like one.
	await delaySubmits(page);
	await password.fill(user.password);
	await dialog.getByRole("button", { name: "Delete account" }).click();
	await expect(dialog.getByRole("button", { name: "Deleting…" })).toBeVisible();
	await expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
	await page.keyboard.press("Escape");
	await expect(dialog).toBeVisible();
	await expect(page).toHaveURL("/auth/deleted");
	await expect(page.getByRole("heading", { name: "Your account is deleted" })).toBeVisible();

	const { error } = await createPublicClient().auth.signInWithPassword(user);
	expect(error?.code).toBe("invalid_credentials");
	expect(await countOf("user_profile", "id", user.id)).toBe(0);
	expect(await countOf("item", "user_id", user.id)).toBe(0);
	expect(await countOf("item", "user_id", bystander.id)).toBe(1);

	// Nothing is left in the browser either.
	await page.goBack();
	await expect(page).toHaveURL("/login");
	await expect(page.getByText("My secret")).toBeHidden();
	await expect(page.getByText(user.email)).toBeHidden();
	await signIn(page, bystander);
	await expect(page.getByText("My secret")).toBeHidden();
});
