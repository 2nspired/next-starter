import { describe, expect, it } from "vitest";

import { emailSchema, loginSchema, resetPasswordSchema } from "@/lib/schemas/auth-schemas";

describe("auth schemas", () => {
	it("cleans up the email", () => {
		expect(emailSchema.parse("  Jane@Example.com ")).toBe("jane@example.com");
	});

	it("keeps spaces in passwords", () => {
		const password = " correct horse battery staple ";
		const parsed = resetPasswordSchema.parse({ password, confirmPassword: password });
		expect(parsed.password).toBe(password);
	});

	it.each([
		["short", "short"],
		["longer than bcrypt can hash", "é".repeat(37)],
	])("rejects a new password that is %s", (_name, password) => {
		const result = resetPasswordSchema.safeParse({ password, confirmPassword: password });
		expect(result.success).toBe(false);
	});

	it("rejects a mismatched confirmation", () => {
		const result = resetPasswordSchema.safeParse({
			password: "long enough",
			confirmPassword: "different",
		});
		expect(result.error?.issues[0]?.message).toBe("Passwords do not match.");
	});

	it("does not apply new-password rules when signing in", () => {
		expect(loginSchema.safeParse({ email: "a@b.co", password: "old" }).success).toBe(true);
	});
});
