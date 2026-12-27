/** What a Server Action returns: nothing when it worked, or a message to show. */
export type ActionResult = { error?: string };

/** For the sign-in and account forms. */
export type FormState = ActionResult & {
	/** The name of the field the error is about, if it is about one. */
	field?: string;
	/** Refills these fields, because React clears the form after each submit. Never put a password here. */
	values?: Record<string, string>;
	/** Shown when it worked and the visitor stays on the page. */
	done?: string;
};
