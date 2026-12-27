// Tests for the dashboard's Server Actions. Anyone can call these with any arguments, so each one
// must check the user and the input itself.

import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	requireUser: vi.fn(),
	refresh: vi.fn(),
	create: vi.fn(),
	update: vi.fn(),
	delete: vi.fn(),
}));

vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("@/lib/auth/session", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/server/services/item-service", () => ({ itemService: mocks }));

import { addItem, deleteItem, setItemCompleted } from "@/app/(main)/dashboard/actions";

import { toFormData } from "./form-data";

const ID = "3f0c1d4e-8a52-4c7e-9d0b-6a1f2e3d4c5b";
const services = [mocks.create, mocks.update, mocks.delete];

describe("dashboard actions", () => {
	beforeEach(() => {
		vi.resetAllMocks();
		mocks.requireUser.mockResolvedValue({ id: "user-1", email: "a@example.com" });
		for (const service of services) service.mockResolvedValue({ success: true, data: {} });
	});

	it.each([
		["addItem", () => addItem({}, toFormData({ title: "Buy milk" }))],
		["setItemCompleted", () => setItemCompleted(ID, true)],
		["deleteItem", () => deleteItem(ID)],
	])("%s does nothing for a signed-out visitor", async (_name, call) => {
		// redirect() works by throwing.
		mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT"));

		await expect(call()).rejects.toThrow("NEXT_REDIRECT");
		for (const service of services) expect(service).not.toHaveBeenCalled();
	});

	it("acts as the signed-in user and refreshes the page", async () => {
		expect(await addItem({}, toFormData({ title: "  Buy milk " }))).toEqual({});
		expect(mocks.create).toHaveBeenCalledWith("user-1", { title: "Buy milk" });

		expect(await setItemCompleted(ID, true)).toEqual({});
		expect(mocks.update).toHaveBeenCalledWith("user-1", ID, { completed: true });

		expect(await deleteItem(ID)).toEqual({});
		expect(mocks.delete).toHaveBeenCalledWith("user-1", ID);

		expect(mocks.refresh).toHaveBeenCalledTimes(3);
	});

	it("explains invalid input and keeps what the user typed", async () => {
		const title = "x".repeat(201);

		expect(await addItem({}, toFormData({ title: "   " }))).toEqual({
			error: "Title is required.",
			title: "   ",
		});
		expect(await addItem({}, toFormData({ title }))).toEqual({
			error: "Title is too long.",
			title,
		});
		expect(mocks.create).not.toHaveBeenCalled();
	});

	it("refuses arguments the page would never send", async () => {
		// @ts-expect-error a direct request can send anything
		expect(await setItemCompleted({ not: "an id" }, "yes")).toHaveProperty("error");
		expect(await deleteItem("1 or 1=1")).toHaveProperty("error");
		for (const service of services) expect(service).not.toHaveBeenCalled();
	});

	it("passes on a failure and leaves the page as it is", async () => {
		const failure = { success: false, error: { code: "NOT_FOUND", message: "Item not found." } };
		for (const service of services) service.mockResolvedValue(failure);

		expect(await addItem({}, toFormData({ title: "Buy milk" }))).toEqual({
			error: "Item not found.",
			title: "Buy milk",
		});
		expect(await setItemCompleted(ID, true)).toEqual({ error: "Item not found." });
		expect(await deleteItem(ID)).toEqual({ error: "Item not found." });
		expect(mocks.refresh).not.toHaveBeenCalled();
	});
});
