"use client";

import { Plus } from "lucide-react";
import { useActionState, useId } from "react";

import { addItem } from "@/app/(main)/dashboard/actions";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

export function AddItemForm() {
	const [state, formAction, pending] = useActionState(addItem, {});
	const errorId = useId();

	return (
		<form action={formAction} className="flex flex-col gap-2">
			<div className="flex gap-2">
				<Input
					name="title"
					defaultValue={state.title}
					placeholder="Buy milk…"
					aria-label="Item title"
					aria-invalid={state.error ? true : undefined}
					aria-describedby={state.error && errorId}
					maxLength={200}
					autoComplete="off"
					required
				/>
				<Button type="submit" disabled={pending} focusableWhenDisabled>
					{pending ? <Spinner /> : <Plus />}
					Add
				</Button>
			</div>
			<FieldError id={errorId}>{state.error}</FieldError>
		</form>
	);
}
