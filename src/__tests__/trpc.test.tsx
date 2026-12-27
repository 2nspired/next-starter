// Runs tRPC from Client Components through the real route handler. The app's own pages load their
// data on the server, so these tests keep tRPC ready for the screens that need it.

import { useSuspenseQuery } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Component, Suspense } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	getSessionUser: vi.fn(),
	list: vi.fn(),
	create: vi.fn(),
	getUserProfile: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@/server/services/item-service", () => ({
	itemService: { list: mocks.list, create: mocks.create },
}));
vi.mock("@/server/services/user-service", () => ({
	userService: { getUserProfile: mocks.getUserProfile },
}));

import { GET, POST } from "@/app/api/trpc/[trpc]/route";
import { TRPCReactProvider, useTRPC } from "@/trpc/client";

const DATABASE_ERROR = 'password authentication failed for user "app_user"';

function items(title: string) {
	return { success: true, data: [{ id: "1", title, createdAt: new Date("2026-06-15") }] };
}

function Titles() {
	const trpc = useTRPC();
	const { data } = useSuspenseQuery(trpc.item.list.queryOptions(undefined, { retry: false }));
	return <p>{data.map(({ title, createdAt }) => `${title} ${createdAt.getFullYear()}`)}</p>;
}

/** Like Next.js does with error.tsx: shows the error, and renders the page again on retry. */
class ErrorPage extends Component<{ children: React.ReactNode }, { error?: Error }> {
	override state: { error?: Error } = {};
	static getDerivedStateFromError(error: Error) {
		return { error };
	}
	override render() {
		if (!this.state.error) return this.props.children;
		return (
			<button type="button" onClick={() => this.setState({ error: undefined })}>
				Try again: {this.state.error.message}
			</button>
		);
	}
}

function renderScreen(userId: string) {
	return render(
		<ErrorPage>
			<TRPCReactProvider userId={userId}>
				<Suspense fallback="Loading">
					<Titles />
				</Suspense>
			</TRPCReactProvider>
		</ErrorPage>
	);
}

let logged: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	vi.resetAllMocks();
	vi.stubGlobal("fetch", (url: string, init: RequestInit) => GET(new Request(url, init)));
	vi.spyOn(console, "log").mockImplementation(() => {});
	logged = vi.spyOn(console, "error").mockImplementation(() => {});
	mocks.getSessionUser.mockResolvedValue({ id: "user-1", email: "a@example.com" });
});

describe("in the browser", () => {
	it("loads the user's data, with dates still dates", async () => {
		mocks.list.mockResolvedValue(items("Buy milk"));
		await act(async () => renderScreen("user-loads"));

		expect(await screen.findByText("Buy milk 2026")).toBeDefined();
		expect(mocks.list).toHaveBeenCalledWith("user-1");
	});

	it("loads again after an error when the user retries", async () => {
		const failure = { code: "LIST_FAILED", message: "Failed to fetch items." };
		mocks.list.mockResolvedValueOnce({ success: false, error: failure });
		await act(async () => renderScreen("user-retries"));
		const retry = await screen.findByText("Try again: Failed to fetch items.");

		mocks.list.mockResolvedValue(items("Back again"));
		await act(async () => fireEvent.click(retry));

		expect(await screen.findByText("Back again 2026")).toBeDefined();
	});

	it("never shows the previous user's data to the next one", async () => {
		mocks.list.mockResolvedValue(items("First user's secret"));
		const { unmount } = await act(async () => renderScreen("user-first"));
		await screen.findByText("First user's secret 2026");
		unmount();

		mocks.list.mockReturnValue(new Promise(() => {}));
		await act(async () => renderScreen("user-second"));

		expect(screen.queryByText("First user's secret 2026")).toBeNull();
		expect(screen.getByText("Loading")).toBeDefined();
	});
});

describe("errors", () => {
	const url = "http://localhost/api/trpc";
	const message = async (response: Response) =>
		((await response.json()) as { error: { json: { message: string } } }).error.json.message;

	it("logs an unexpected error and keeps its details off the network", async () => {
		mocks.getUserProfile.mockRejectedValue(new Error(DATABASE_ERROR));
		const response = await GET(new Request(`${url}/user.getProfile`));

		expect(response.status).toBe(500);
		expect(await message(response)).toBe("Something went wrong. Try again.");
		expect(logged.mock.calls.flat().map(String).join()).toContain(DATABASE_ERROR);
	});

	it("explains invalid input in plain words", async () => {
		const response = await POST(
			new Request(`${url}/item.create`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ json: { title: " " } }),
			})
		);

		expect(response.status).toBe(400);
		expect(await message(response)).toBe("Title is required.");
	});
});
