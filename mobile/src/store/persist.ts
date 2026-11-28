import { mergeAccounts } from "@/common/utils/mergeAccounts";
import { loadJson, saveJson } from "@/common/utils/persist";
import { staffRestored } from "@/modules/staff/store/staffSlice";
import type { Staff } from "@/modules/staff/types/staff.types";
import { store } from "./index";

interface Saved {
	v: 1;
	staff: Staff[];
}

const isStaff = (x: unknown): x is Staff => {
	const s = x as Partial<Staff> | null;
	return !!s && typeof s.id === "string" && typeof s.email === "string" && typeof s.password === "string" && typeof s.name === "string" && typeof s.active === "boolean";
};

let started = false;

// Loads the accounts saved on this device (so a changed or reset password survives closing the app),
// then keeps saving whenever they change. Resolves once the store is ready for the sign-in screen.
export async function restoreAccounts(): Promise<void> {
	if (started) return;
	started = true;
	const saved = await loadJson<Saved>();
	if (saved?.v === 1 && Array.isArray(saved.staff) && saved.staff.length > 0 && saved.staff.every(isStaff)) {
		// Layered over the built-in accounts, so accounts added to the app since this was saved still appear.
		store.dispatch(staffRestored(mergeAccounts(store.getState().staff.staff, saved.staff)));
	}
	let last = store.getState().staff.staff;
	let timer: ReturnType<typeof setTimeout> | null = null;
	store.subscribe(() => {
		const now = store.getState().staff.staff;
		if (now === last) return;
		last = now;
		if (timer) clearTimeout(timer);
		timer = setTimeout(() => { void saveJson({ v: 1, staff: store.getState().staff.staff } satisfies Saved); }, 250);
	});
}
