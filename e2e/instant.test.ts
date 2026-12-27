import { instant } from "@next/playwright";

import { expect, signIn, test } from "./helpers";

// What a visitor sees before any server work finishes. If one of these fails, something new
// blocks the page: move it behind <Suspense>, or cache it.

test("the landing page shows before the server answers", async ({ page, baseURL }) => {
	await instant(
		page,
		async () => {
			await page.goto("/");
			await expect(page.getByRole("link", { name: "Get started" })).toBeVisible();
		},
		{ baseURL }
	);
});

test("sign-in opens instantly from the landing page", async ({ page }) => {
	await page.goto("/");

	await instant(page, async () => {
		await page.getByRole("link", { name: "Get started" }).click();
		await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
	});
});

test("the dashboard shell shows before the user and items load", async ({
	page,
	baseURL,
	createUser,
}) => {
	const user = await createUser();
	await signIn(page, user);

	await instant(
		page,
		async () => {
			await page.goto("/dashboard");
			await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
			await expect(page.getByRole("heading", { name: "Items" })).toBeVisible();
			await expect(page.getByLabel("Item title")).toBeVisible();
			await expect(page.getByRole("status", { name: "Loading items" })).toBeVisible();
		},
		{ baseURL }
	);

	await expect(page.getByText("No items yet")).toBeVisible();
	await expect(page.getByText(user.email)).toBeVisible();
});

test("the account shell shows before the user loads", async ({ page, baseURL, createUser }) => {
	const user = await createUser();
	await signIn(page, user);

	await instant(
		page,
		async () => {
			await page.goto("/account");
			await expect(page.getByRole("heading", { name: "Account", exact: true })).toBeVisible();
			await expect(page.getByLabel("Current password")).toBeVisible();
			await expect(page.getByRole("status", { name: "Loading your name" })).toBeVisible();
		},
		{ baseURL }
	);

	await expect(page.getByLabel("Name", { exact: true })).toBeVisible();
});
