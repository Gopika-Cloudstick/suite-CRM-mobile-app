import { File, Paths } from "expo-file-system";

import { API_URL } from "./config";
import type { LoginUser } from "./sync";

// The signed-in person survives closing the app: the login token and who they are, in one small file in the app's private folder.
export interface SavedSession {
	token: string;
	userId: number;
	user: LoginUser;
}

const file = () => new File(Paths.document, "urbanclub-session.json");

// A login is only good on the server it was made on. One saved for another server (or saved before the server was recorded)
// is thrown away, so its token and person are never sent to this server: the person signs in again.
export async function loadSession(): Promise<SavedSession | null> {
	try {
		const f = file();
		if (!f.exists) return null;
		const s = JSON.parse(await f.text()) as SavedSession & { server?: string };
		if (s?.server !== API_URL) {
			f.delete();
			return null;
		}
		return s.token && s.userId ? { token: s.token, userId: s.userId, user: s.user } : null;
	} catch {
		return null;
	}
}

export async function saveSession(s: SavedSession | null): Promise<void> {
	try {
		const f = file();
		if (!s) {
			if (f.exists) f.delete();
			return;
		}
		if (!f.exists) f.create();
		await f.write(JSON.stringify({ ...s, server: API_URL }));
	} catch {
		// Storage can fail; the person just signs in again next time.
	}
}
