"use client";

import { Check, Trash2 } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { deleteItem, setItemCompleted } from "@/app/(main)/dashboard/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ItemRow({
	id,
	title,
	completed: savedCompleted,
}: {
	id: string;
	title: string;
	completed: boolean;
}) {
	// Shows the new value right away, and falls back to the saved one if the action fails.
	const [completed, setCompleted] = useOptimistic(savedCompleted);
	const [, startToggle] = useTransition();
	const [deleting, startDelete] = useTransition();

	const handleToggle = () =>
		startToggle(async () => {
			setCompleted(!completed);
			const { error } = await setItemCompleted(id, !completed);
			if (error) toast.error(error);
		});

	const handleDelete = () =>
		startDelete(async () => {
			const { error } = await deleteItem(id);
			if (error) toast.error(error);
			else toast.success("Item deleted");
		});

	return (
		<li className={cn("flex items-center gap-3 py-3", deleting && "opacity-50")}>
			<Button
				variant={completed ? "default" : "outline"}
				size="icon"
				aria-label={`Mark "${title}" as ${completed ? "not done" : "done"}`}
				onClick={handleToggle}
			>
				{completed && <Check />}
			</Button>
			<span
				className={cn(
					"min-w-0 flex-1 break-words",
					completed && "text-muted-foreground line-through"
				)}
			>
				{title}
			</span>
			<Button
				variant="ghost"
				size="icon"
				className="text-muted-foreground hover:text-destructive"
				aria-label={`Delete "${title}"`}
				disabled={deleting}
				onClick={handleDelete}
			>
				<Trash2 />
			</Button>
		</li>
	);
}
