"use client";

import { useActionState, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { SubmitButton } from "@/components/submit-button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/types/action-result";

export type AuthField = {
	/** What the action calls it. */
	name: string;
	label: string;
	autoComplete: React.HTMLInputAutoCompleteAttribute;
	/** Shown next to the label, such as a "Forgot password?" link. */
	aside?: React.ReactNode;
	/** Shown below the field, such as what a password needs. */
	hint?: string;
} & (
	| { type: "password"; minLength?: number }
	| { type: "email" | "text"; defaultValue?: string; optional?: boolean }
);

type AuthFormProps = {
	action: (state: FormState, formData: FormData) => Promise<FormState>;
	fields: AuthField[];
	submitLabel: string;
	pendingLabel: string;
	submitVariant?: React.ComponentProps<typeof SubmitButton>["variant"];
	/** Goes inside the form, below the submit button. */
	children?: React.ReactNode;
};

/** A form for the sign-in and account actions. Works before JavaScript loads. */
export function AuthForm(props: AuthFormProps) {
	// Next.js keeps pages alive after you leave them. A new key empties the form at that point, so
	// nobody comes back to an old error or a typed password.
	const [visit, setVisit] = useState(0);
	useLayoutEffect(() => () => setVisit((count) => count + 1), []);

	return <Form key={visit} {...props} />;
}

function Form({
	action,
	fields,
	submitLabel,
	pendingLabel,
	submitVariant,
	children,
}: AuthFormProps) {
	const [state, formAction] = useActionState(action, {});
	const form = useRef<HTMLFormElement>(null);
	const id = useId();

	// Takes the visitor to the field to fix, or to the first one when the error isn't about a field.
	useEffect(() => {
		if (!state.error) return;
		const inputs = form.current?.querySelectorAll("input") ?? [];
		const failed = [...inputs].find((input) => input.name === state.field);
		(failed ?? inputs[0])?.focus();
	}, [state]);

	const error = <FieldError id={`${id}-error`}>{state.error}</FieldError>;

	return (
		<form ref={form} action={formAction}>
			<FieldGroup>
				{fields.map((field) => {
					const { name, label, type, autoComplete, aside, hint } = field;
					const inputId = `${id}-${name}`;
					const invalid = state.field === name || undefined;
					const describedBy = [hint && `${inputId}-hint`, invalid && `${id}-error`];
					return (
						<Field key={name} data-invalid={invalid}>
							<div className="flex items-center justify-between">
								<FieldLabel htmlFor={inputId}>{label}</FieldLabel>
								{aside}
							</div>
							<Input
								id={inputId}
								name={name}
								type={type}
								autoComplete={autoComplete}
								spellCheck={false}
								aria-invalid={invalid}
								aria-describedby={describedBy.filter(Boolean).join(" ") || undefined}
								{...(field.type === "password"
									? { minLength: field.minLength, required: true }
									: {
											defaultValue: state.values?.[name] ?? field.defaultValue,
											required: !field.optional,
										})}
							/>
							{hint && <FieldDescription id={`${inputId}-hint`}>{hint}</FieldDescription>}
							{invalid && error}
						</Field>
					);
				})}

				{!fields.some(({ name }) => name === state.field) && error}

				{/* Always there, because screen readers only announce changes to an element they know. */}
				<p role="status" className="text-sm text-muted-foreground empty:sr-only">
					{state.done}
				</p>

				<SubmitButton pendingLabel={pendingLabel} variant={submitVariant}>
					{submitLabel}
				</SubmitButton>
				{children}
			</FieldGroup>
		</form>
	);
}
