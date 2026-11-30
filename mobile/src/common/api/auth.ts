import { request, setApiSession, setUnauthorizedHandler } from "./client";
import { loadSession, saveSession } from "./session";
import { syncAll, type LoginUser } from "./sync";
import { store } from "@/store";
import { signIn, signOut } from "@/modules/settings/store/settingsSlice";

const enter = (user: LoginUser) => store.dispatch(signIn({ userId: String(user.id), name: user.name, branch: user.branch_id ? String(user.branch_id) : "" }));

// Signs in with the server. Throws an ApiError whose message is shown on the sign-in screen.
export async function loginWithServer(email: string, password: string): Promise<void> {
	const r = await request<any>("POST", "/login", { body: { email: email.trim(), password } });
	const { token, user } = r.data as { token: string; user: LoginUser };
	setApiSession({ token, userId: user.id });
	try {
		await syncAll(user);
	} catch (e) {
		setApiSession(null);
		throw e;
	}
	await saveSession({ token, userId: user.id, user });
	enter(user);
}

// Called once when the app opens: if the person was signed in, go straight back in (their token is checked by loading the data).
export async function restoreServerSession(): Promise<void> {
	setUnauthorizedHandler(() => { void logoutFromServer(); });
	const saved = await loadSession();
	if (!saved) return;
	setApiSession({ token: saved.token, userId: saved.userId });
	try {
		await syncAll(saved.user);
		enter(saved.user);
	} catch {
		// Server unreachable or the token has expired: show the sign-in screen.
		setApiSession(null);
	}
}

export async function logoutFromServer(): Promise<void> {
	setApiSession(null);
	await saveSession(null);
	store.dispatch(signOut());
}
