/** What a Server Action gets when a form with these values is submitted. */
export function toFormData(values: Record<string, string>) {
	const formData = new FormData();
	for (const [name, value] of Object.entries(values)) formData.set(name, value);
	return formData;
}
