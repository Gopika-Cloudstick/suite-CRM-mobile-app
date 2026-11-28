import type { Staff } from "@/modules/staff/types/staff.types";

/**
 * Lays the accounts saved on this device over the built-in ones.
 * - A built-in account that was saved keeps what was saved (a changed or reset password, deactivation, edited details).
 * - A built-in account that is not in the saved list (one added to the app since it was saved) is kept, so new demo
 *   accounts such as the Super Admin always appear.
 * - An account created in the app and saved is kept too.
 * Replacing the built-in list with the saved one instead would hide every account added after the first save.
 */
export function mergeAccounts(builtIn: Staff[], saved: Staff[]): Staff[] {
	const savedById = new Map(saved.map((s) => [s.id, s]));
	const builtInIds = new Set(builtIn.map((s) => s.id));
	const merged = builtIn.map((b) => ({ ...b, ...savedById.get(b.id) }));
	for (const s of saved) if (!builtInIds.has(s.id)) merged.push(s);
	return merged;
}
