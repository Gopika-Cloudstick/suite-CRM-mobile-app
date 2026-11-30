import { api, ApiError } from "./client";
import { mapAccessory, mapBooking, mapBranch, mapCategory, mapCustomer, mapGarment, mapPermissions, mapRole, mapSettings, mapStaff } from "./mappers";
import { store } from "@/store";
import { bookingsLoaded } from "@/modules/bookings/store/bookingSlice";
import { branchesLoaded } from "@/modules/branches/store/branchSlice";
import { customersLoaded } from "@/modules/customers/store/customerSlice";
import { inventoryLoaded } from "@/modules/inventory/store/inventorySlice";
import { saveSettings } from "@/modules/settings/store/settingsSlice";
import { rolesRestored, staffRestored } from "@/modules/staff/store/staffSlice";
import type { Role } from "@/modules/staff/types/staff.types";

// A role that may not see a list simply gets an empty one; any other failure (no network, server down) is passed on.
async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
	try {
		return await p;
	} catch (e) {
		if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return fallback;
		throw e;
	}
}

// Runs `fn` over `items`, a few at a time, so a long list does not open hundreds of connections at once.
async function pool<T, R>(items: T[], size: number, fn: (x: T) => Promise<R>): Promise<R[]> {
	const out: R[] = new Array(items.length);
	let next = 0;
	await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
		while (next < items.length) {
			const i = next++;
			out[i] = await fn(items[i]);
		}
	}));
	return out;
}

// The person who signed in, as the login call describes them.
export interface LoginUser {
	id: number;
	name: string;
	email: string;
	role_id: number;
	role_name: string;
	branch_id: number | null;
	max_discount_pct: number;
}
// The last person synced for; a pull to refresh does not know who, so it reuses this.
let lastMe: LoginUser | undefined;

let running: Promise<void> | null = null;

// Loads everything the screens show from the server and puts it in the store. Safe to call again (pull to refresh):
// a second call while one is running just waits for it.
export function syncAll(me?: LoginUser): Promise<void> {
	if (me) lastMe = me;
	if (!running) running = doSync(me ?? lastMe).finally(() => { running = null; });
	return running;
}

async function doSync(me?: LoginUser) {
	const [byModule, settings, branches, staff, rentalCust, saleCust, categories, accessories, garments, bookingRows] = await Promise.all([
		safe(api.get("/permissions/by-employee").then((r) => r.data ?? {}), {}),
		safe(api.get("/setting").then((r) => r.data ?? {}), {}),
		safe(api.list("/branch"), []),
		safe(api.list("/staff"), []),
		safe(api.list("/customer", { type: "rental" }), []),
		safe(api.list("/customer", { type: "sale" }), []),
		safe(api.list("/category", { kind: "garment" }), []),
		safe(api.list("/accessory"), []),
		safe(api.list("/garment", { is_active: "all" }), []),
		safe(api.list("/booking"), [])
	]);

	// Garment lists leave out accessories, so the garments that have some are read one by one.
	const withAcc = (garments as any[]).filter((g) => g.accessory_count > 0);
	const accOf = new Map<number, any[]>();
	await pool(withAcc, 8, async (g) => {
		const d = await safe(api.get("/garment/" + g.id).then((r) => r.data), null);
		if (d) accOf.set(g.id, d.accessories ?? []);
	});
	// A booking's garments, alterations, history and deposit are in its own record; its payments are in its invoice.
	const bookings = await pool(bookingRows as any[], 8, async (row) => {
		const [detail, inv] = await Promise.all([
			safe(api.get("/booking/" + row.id).then((r) => r.data), null),
			row.invoice_id ? safe(api.get("/invoice/" + row.invoice_id).then((r) => r.data), null) : Promise.resolve(null)
		]);
		return detail ? mapBooking(detail, inv) : null;
	});

	// Who is signed in, their role and what it allows.
	const roleId = String(me?.role_id ?? 0);
	const roles: Role[] = [...new Map([
		...((staff as any[]).map((s) => [String(s.role_id), mapRole({ id: s.role_id, name: s.role_name, is_active: true })] as const)),
		...(me ? [[roleId, mapRole({ id: me.role_id, name: me.role_name, is_active: true })] as const] : [])
	]).values()];
	const { perms, special } = mapPermissions(roleId, byModule as any);
	roles.forEach((r) => { if (!perms[r.id]) { perms[r.id] = {}; special[r.id] = { ...special[roleId] }; Object.keys(special[r.id]).forEach((k) => { (special[r.id] as any)[k] = false; }); } });

	const s = store.dispatch;
	s(saveSettings(mapSettings(settings as any)));
	s(branchesLoaded((branches as any[]).map(mapBranch)));
	// The signed-in person is always in the list, even when their role may not view staff.
	const people = (staff as any[]).map(mapStaff);
	if (me && !people.some((x) => x.id === String(me.id))) people.push(mapStaff({ id: me.id, name: me.name, email: me.email, role_name: me.role_name, branch_id: me.branch_id, max_discount_pct: me.max_discount_pct, is_active: true }));
	s(staffRestored(people));
	s(rolesRestored({ roles, perms, special }));
	s(customersLoaded([...(rentalCust as any[]), ...(saleCust as any[])].map(mapCustomer)));
	s(inventoryLoaded({ garments: (garments as any[]).map((g) => mapGarment(g, accOf.get(g.id) ?? [])), categories: (categories as any[]).map(mapCategory), accessories: (accessories as any[]).map(mapAccessory) }));
	s(bookingsLoaded(bookings.filter((b): b is NonNullable<typeof b> => !!b)));
}
