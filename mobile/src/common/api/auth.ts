import { cleanName } from "@/common/utils/format";
import { request, setApiSession, setUnauthorizedHandler } from "./client";
import { loadSession, saveSession } from "./session";
import { setHydrated, syncAll, type LoginUser } from "./sync";
import { startDueTransfers } from "@/modules/transfers/store/transferThunks";
import { store } from "@/store";
import { signIn, signOut } from "@/modules/settings/store/settingsSlice";

const enter = (user: LoginUser) => store.dispatch(signIn({ userId: String(user.id), name: cleanName(user.name), branch: user.branch_id ? String(user.branch_id) : "" }));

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
	// Go straight in; the app shows a loading view while the data loads, instead of a blank screen before it opens.
	setHydrated(false);
	enter(saved.user);
	syncAll(saved.user).then(() => store.dispatch(startDueTransfers())).catch(() => {
		// Server unreachable or the token has expired: back to the sign-in screen (the saved login is kept).
		setApiSession(null);
		store.dispatch(signOut());
	});
}

export async function logoutFromServer(): Promise<void> {
	setApiSession(null);
	await saveSession(null);
	setHydrated(false);
	store.dispatch(signOut());
}
