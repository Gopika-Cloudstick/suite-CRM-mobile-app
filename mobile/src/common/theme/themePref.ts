import { File, Paths } from "expo-file-system";

import { store } from "@/store";
import { setTheme } from "@/modules/settings/store/settingsSlice";
import type { ThemePref } from "@/modules/settings/types/settings.types";

// The theme is a preference of this device, not of the signed-in person: it lives in its own small file (apart from the login), so it
// survives closing the app and also signing out and in again.
const file = () => new File(Paths.document, "urbanclub-theme.json");

async function load(): Promise<ThemePref | null> {
	try {
		const f = file();
		if (!f.exists) return null;
		const v = (JSON.parse(await f.text()) as { theme?: string } | null)?.theme;
		return v === "dark" || v === "light" ? v : null;
	} catch {
		return null; // unreadable: keep the default (light)
	}
}

async function save(theme: ThemePref): Promise<void> {
	try {
		const f = file();
		if (!f.exists) f.create();
		await f.write(JSON.stringify({ theme }));
	} catch {
		// Storage can fail; the choice still holds for this session.
	}
}

let started = false;

/**
 * Puts the saved theme back (call it before the first screen is shown) and from then on saves every change of it.
 * Resolves once the saved choice is in the store.
 */
export async function restoreTheme(): Promise<void> {
	if (started) return;
	started = true;
	const saved = await load();
	if (saved && saved !== store.getState().settings.theme) store.dispatch(setTheme(saved));
	let last = store.getState().settings.theme;
	store.subscribe(() => {
		const now = store.getState().settings.theme;
		if (now === last) return;
		last = now;
		void save(now);
	});
}
