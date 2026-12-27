"use client";

import { useActionState, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { SubmitButton } from "@/components/submit-button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/types/action-result";

type AuthField = {
	name: "email" | "displayName" | "currentPassword" | "password" | "confirmPassword";
	label: string;
	autoComplete: "email" | "name" | "current-password" | "new-password";
	/** For displayName, which may also stay empty. */
	defaultValue?: string;
	/** Shown next to the label, such as a "Forgot password?" link. */
	aside?: React.ReactNode;
};

type AuthFormProps = {
	action: (state: FormState, formData: FormData) => Promise<FormState>;
	fields: AuthField[];
	submitLabel: string;
	pendingLabel: string;
	/** For a submit that can't be undone. */
	destructive?: boolean;
};

/** A form for the sign-in and account actions. Works before JavaScript loads. */
export function AuthForm(props: AuthFormProps) {
	// Next.js keeps pages alive after you leave them. A new key empties the form at that point, so
	// nobody comes back to an old error or a typed password.
	const [visit, setVisit] = useState(0);
	useLayoutEffect(() => () => setVisit((count) => count + 1), []);

	return <Form key={visit} {...props} />;
}

function Form({ action, fields, submitLabel, pendingLabel, destructive }: AuthFormProps) {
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

	return (
		<form ref={form} action={formAction}>
			<FieldGroup>
				{fields.map(({ name, label, autoComplete, defaultValue, aside }) => {
					const invalid = state.field === name || undefined;
					const isPassword = name !== "email" && name !== "displayName";
					return (
						<Field key={name} data-invalid={invalid}>
							<div className="flex items-center justify-between">
								<FieldLabel htmlFor={`${id}-${name}`}>{label}</FieldLabel>
								{aside}
							</div>
							<Input
								id={`${id}-${name}`}
								name={name}
								type={isPassword ? "password" : name === "email" ? "email" : "text"}
								autoComplete={autoComplete}
								spellCheck={false}
								defaultValue={isPassword ? undefined : (state[name] ?? defaultValue)}
								aria-invalid={invalid}
								aria-describedby={invalid && `${id}-error`}
								required={name !== "displayName"}
							/>
						</Field>
					);
				})}

				<FieldError id={`${id}-error`}>{state.error}</FieldError>

				{state.done && (
					<p role="status" className="text-sm text-muted-foreground">
						{state.done}
					</p>
				)}

				<SubmitButton pendingLabel={pendingLabel} variant={destructive ? "destructive" : "default"}>
					{submitLabel}
				</SubmitButton>
			</FieldGroup>
		</form>
	);
}
