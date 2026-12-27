// Tests for itemService — demonstrates mocking the database.
//
// Unit tests should be fast and not require a database connection, so we replace
// `@/prisma/db` with a fake. The real queries are covered by the tests in e2e/.

import { beforeEach, describe, expect, it, vi } from "vitest";

// Step 1: Build the fake. Prisma queries are chains, so where() and orderBy() return the fake
// itself and the last call in the chain returns the data.
const item = vi.hoisted(() => ({
	where: vi.fn(),
	orderBy: vi.fn(),
	all: vi.fn(),
	first: vi.fn(),
	create: vi.fn(),
	updateFirst: vi.fn(),
	deleteFirst: vi.fn(),
}));

// Step 2: Any code that imports `@/prisma/db` now gets the fake.
vi.mock("@/prisma/db", () => ({ db: { orm: { public: { Item: item } } } }));

import { itemService } from "@/server/services/item-service";

const USER = "user-1";
const fakeItem = { id: "1", userId: USER, title: "Test item", completed: false };

describe("itemService", () => {
	beforeEach(() => {
		vi.resetAllMocks();
		item.where.mockReturnValue(item);
		item.orderBy.mockReturnValue(item);
		// Failures are logged on purpose, keep them out of the test output.
		vi.spyOn(console, "error").mockImplementation(() => {});
	});

	it("lists only the user's items", async () => {
		item.all.mockResolvedValue([fakeItem]);

		expect(await itemService.list(USER)).toEqual({ success: true, data: [fakeItem] });
		expect(item.where).toHaveBeenCalledWith({ userId: USER });
	});

	it("hides database errors from the caller", async () => {
		item.all.mockRejectedValue(new Error("password authentication failed"));

		expect(await itemService.list(USER)).toEqual({
			success: false,
			error: { code: "LIST_FAILED", message: "Failed to fetch items." },
		});
	});

	it("creates an item for the user, whatever the input says", async () => {
		item.create.mockResolvedValue(fakeItem);
		const input = { title: "Test item", userId: "someone-else" };

		expect(await itemService.create(USER, input)).toEqual({ success: true, data: fakeItem });
		expect(item.create).toHaveBeenCalledWith({ title: "Test item", userId: USER });
	});

	it("saves only the fields it was given", async () => {
		item.updateFirst.mockResolvedValue(fakeItem);

		await itemService.update(USER, "1", { completed: true });
		expect(item.updateFirst).toHaveBeenCalledWith({ completed: true });
	});

	// Prisma bypasses row-level security, so a missing userId filter would expose everyone's items.
	it.each([
		["getById", () => itemService.getById(USER, "1"), item.first],
		["update", () => itemService.update(USER, "1", { completed: true }), item.updateFirst],
		["delete", () => itemService.delete(USER, "1"), item.deleteFirst],
	])("%s is limited to the user's items", async (_name, call, lastStep) => {
		lastStep.mockResolvedValue(null);

		expect(await call()).toMatchObject({ success: false, error: { code: "NOT_FOUND" } });
		expect(item.where).toHaveBeenCalledWith({ id: "1", userId: USER });
	});
});
