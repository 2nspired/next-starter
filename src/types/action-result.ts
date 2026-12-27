/** What a Server Action returns: nothing when it worked, or a message to show. */
export type ActionResult = { error?: string };

/** For the sign-in forms. */
export type FormState = ActionResult & {
	/** The name of the field the error is about, if it is about one. */
	field?: string;
	/** Refills the email field, because React clears the form after each submit. */
	email?: string;
};
