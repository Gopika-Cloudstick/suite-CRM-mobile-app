import { mergeAccounts } from "@/common/utils/mergeAccounts";
import { loadJson, saveJson } from "@/common/utils/persist";
import { saveSettings } from "@/modules/settings/store/settingsSlice";
import type { AppSettings } from "@/modules/settings/types/settings.types";
import { PERMISSION_MODULES } from "@/modules/staff/demo/demo-staff";
import { rolesRestored, staffRestored } from "@/modules/staff/store/staffSlice";
import { SPECIAL_KEYS, type PermissionMap, type Role, type SpecialKey, type SpecialMap, type Staff } from "@/modules/staff/types/staff.types";
import { store } from "./index";

interface Saved {
	v: 1;
	staff: Staff[];
	/** The billing settings (tax, advance, deposit, late fee ...) the person saved on this device. */
	settings?: Partial<AppSettings>;
	/** The roles and what each may do, as edited on the Roles screen. */
	roles?: Role[];
	perms?: PermissionMap;
	special?: SpecialMap;
}

// What Settings can change. Who is signed in, the branch being worked in and the theme are kept out on purpose.
const SETTING_KEYS = ["company", "tax", "advance", "enforceAdvance", "deposit", "depositPct", "lateFee", "lateFeeType", "lateGraceDays", "lateCap", "lateSlabs", "maxDiscountPct", "bufferDays", "bulkThreshold", "bulkRule", "bulkStaffType", "pickupReminderDays", "returnReminderDays", "requireId", "countryCode", "terms", "discountLimit", "banks"] as const;
const pickSettings = (s: AppSettings): Partial<AppSettings> => Object.fromEntries(SETTING_KEYS.map((k) => [k, s[k]]));
const snapshot = (): Saved => { const st = store.getState().staff; return { v: 1, staff: st.staff, settings: pickSettings(store.getState().settings), roles: st.roles, perms: st.perms, special: st.special }; };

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
	if (saved?.v === 1 && Array.isArray(saved.roles) && saved.roles.length > 0 && saved.perms && saved.special && saved.roles.every((r) => typeof r?.id === "string" && typeof r.name === "string" && typeof r.active === "boolean" && !!saved.perms![r.id] && !!saved.special![r.id])) {
		// Anything added to the app since this was saved (a new module or extra permission) starts switched off for the saved roles.
		const perms: PermissionMap = {};
		const special: SpecialMap = {};
		saved.roles.forEach((r) => {
			perms[r.id] = Object.fromEntries(PERMISSION_MODULES.map((m) => [m, saved.perms![r.id][m] ?? { view: false, change: false }]));
			special[r.id] = Object.fromEntries(SPECIAL_KEYS.map((k) => [k, !!saved.special![r.id][k]])) as Record<SpecialKey, boolean>;
		});
		store.dispatch(rolesRestored({ roles: saved.roles, perms, special }));
	}
	if (saved?.v === 1 && saved.settings && typeof saved.settings === "object") store.dispatch(saveSettings(pickSettings({ ...store.getState().settings, ...saved.settings })));
	let last = store.getState().staff.staff;
	let lastRoles = store.getState().staff.roles;
	let lastPerms = store.getState().staff.perms;
	let lastSpecial = store.getState().staff.special;
	let lastSettings = pickSettings(store.getState().settings);
	let timer: ReturnType<typeof setTimeout> | null = null;
	store.subscribe(() => {
		const now = store.getState().staff.staff;
		const nowSettings = pickSettings(store.getState().settings);
		const settingsSame = SETTING_KEYS.every((k) => JSON.stringify(nowSettings[k]) === JSON.stringify(lastSettings[k]));
		const st = store.getState().staff;
		if (now === last && settingsSame && st.roles === lastRoles && st.perms === lastPerms && st.special === lastSpecial) return;
		last = now;
		lastRoles = st.roles;
		lastPerms = st.perms;
		lastSpecial = st.special;
		lastSettings = nowSettings;
		if (timer) clearTimeout(timer);
		timer = setTimeout(() => { void saveJson(snapshot()); }, 250);
	});
}
