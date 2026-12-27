import { createClient } from "@/lib/supabase/server";

/**
 * Signs out this browser. The logout button posts a plain form here, so the browser loads /login
 * from scratch and drops everything it had cached for this user.
 */
export async function POST() {
	const supabase = await createClient();

	// "local" ends this session only. The default would sign the user out on every device.
	const { error } = await supabase.auth.signOut({ scope: "local" });
	if (error) console.error("[SIGN_OUT] Could not sign out:", error.code, error.message);

	// 303 makes the browser follow with a GET. The address is relative, because behind a proxy the
	// server only knows itself as localhost.
	const target = error ? "/auth/error?reason=sign_out_failed" : "/login";
	return new Response(null, { status: 303, headers: { Location: target } });
}
