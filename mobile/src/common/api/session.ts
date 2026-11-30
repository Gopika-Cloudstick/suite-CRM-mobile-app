import { File, Paths } from "expo-file-system";

import type { LoginUser } from "./sync";

// The signed-in person survives closing the app: the login token and who they are, in one small file in the app's private folder.
export interface SavedSession {
	token: string;
	userId: number;
	user: LoginUser;
}

const file = () => new File(Paths.document, "urbanclub-session.json");

export async function loadSession(): Promise<SavedSession | null> {
	try {
		const f = file();
		if (!f.exists) return null;
		const s = JSON.parse(await f.text()) as SavedSession;
		return s?.token && s?.userId ? s : null;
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
		await f.write(JSON.stringify(s));
	} catch {
		// Storage can fail; the person just signs in again next time.
	}
}
