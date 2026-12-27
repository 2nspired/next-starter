import { ItemRow } from "@/components/items/item-row";
import { Skeleton } from "@/components/ui/skeleton";
import type { Item } from "@/prisma/db";

export function ItemList({ items }: { items: Item[] }) {
	if (items.length === 0) {
		return (
			<p className="py-8 text-center text-sm text-muted-foreground">
				No items yet. Create one above!
			</p>
		);
	}

	return (
		<ul className="divide-y">
			{items.map(({ id, title, completed }) => (
				// Only what the row shows. Props of Client Components reach the browser.
				<ItemRow key={id} id={id} title={title} completed={completed} />
			))}
		</ul>
	);
}

export function ItemListSkeleton() {
	return (
		<div className="space-y-3" role="status" aria-label="Loading items">
			{["a", "b", "c"].map((key) => (
				<div key={key} className="flex items-center gap-3 py-1">
					<Skeleton className="size-8" />
					<Skeleton className="h-4 flex-1" />
				</div>
			))}
		</div>
	);
}
