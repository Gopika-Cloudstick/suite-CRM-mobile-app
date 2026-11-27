import { File, Paths } from "expo-file-system";

// Demo build only: there is no server, so the staff accounts (including the password a person set for
// themselves) are kept in one small file in the app's private document folder. Without this a changed
// password lived only in memory and the old one came back the next time the app was opened.
// Real credentials belong on the server; remove this together with the demo data.
const file = () => new File(Paths.document, "urbanclub-accounts.json");

export async function loadJson<T>(): Promise<T | null> {
	try {
		const f = file();
		if (!f.exists) return null;
		return JSON.parse(await f.text()) as T;
	} catch {
		return null; // unreadable or damaged: fall back to the built-in demo data
	}
}

export async function saveJson(value: unknown): Promise<void> {
	try {
		const f = file();
		if (!f.exists) f.create();
		await f.write(JSON.stringify(value));
	} catch {
		// Storage can fail (disk full, restricted); the in-memory value is still correct for this session.
	}
}
