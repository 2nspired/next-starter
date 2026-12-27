import type { Metadata } from "next";
import { Suspense } from "react";

import { AddItemForm } from "@/components/items/add-item-form";
import { ItemList, ItemListSkeleton } from "@/components/items/item-list";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/session";
import { itemService } from "@/server/services/item-service";

export const metadata: Metadata = { title: "Dashboard" };

async function Items() {
	const user = await requireUser();
	const result = await itemService.list(user.id);
	if (!result.success) throw new Error(result.error.message);

	return <ItemList items={result.data} />;
}

export default function DashboardPage() {
	return (
		<div className="mx-auto max-w-2xl space-y-6">
			<div>
				<h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
				<p className="text-muted-foreground">Manage your items below.</p>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>
						<h2>Add item</h2>
					</CardTitle>
					<CardDescription>Create a new item to track.</CardDescription>
				</CardHeader>
				<CardContent>
					<AddItemForm />
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>
						<h2>Items</h2>
					</CardTitle>
				</CardHeader>
				<CardContent>
					<Suspense fallback={<ItemListSkeleton />}>
						<Items />
					</Suspense>
				</CardContent>
			</Card>
		</div>
	);
}
