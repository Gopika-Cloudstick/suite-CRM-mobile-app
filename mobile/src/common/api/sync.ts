import { useSyncExternalStore } from "react";
import { Image } from "expo-image";

import { api, ApiError } from "./client";
import { mapAccessory, bookingsFromAlterations, mapBooking, mapBranch, mapCategory, mapCustomer, mapDiscount, mapEnquiry, mapExpense, mapExpenseCategory, mapGarment, mapMovement, mapPermissions, mapYear, setRawSettings, mapProduct, mapReminder, mapSale, mapSaleCategory, mapTransfer, mapRole, mapSettings, mapStaff, roleWasRead } from "./mappers";
import { store } from "@/store";
import { bookingsLoaded } from "@/modules/bookings/store/bookingSlice";
import { yearsLoaded , branchesLoaded } from "@/modules/branches/store/branchSlice";

import { customersLoaded } from "@/modules/customers/store/customerSlice";
import { discountsLoaded } from "@/modules/invoices/store/discountSlice";
import { expensesLoaded } from "@/modules/expenses/store/expenseSlice";
import { salesLoaded } from "@/modules/sales/store/saleSlice";
import { transfersLoaded } from "@/modules/transfers/store/transferSlice";
import { remindersLoaded } from "@/modules/reminders/store/reminderSlice";
import { enquiriesLoaded } from "@/modules/enquiries/store/enquirySlice";
import { inventoryLoaded } from "@/modules/inventory/store/inventorySlice";
import { saveSettings } from "@/modules/settings/store/settingsSlice";
import { rolesRestored, staffRestored } from "@/modules/staff/store/staffSlice";
import type { Role } from "@/modules/staff/types/staff.types";

// A role that may not see a list simply gets an empty one; any other failure (no network, server down) is passed on.
// Every discount request, with "pending" decided by the server's own pending list (what the website's pending filter and counts use):
// a request that list does not hold is not pending here either, so the two apps cannot disagree on the pending count.
async function fetchDiscounts(): Promise<any[]> {
	const all = (await api.list("/discount")) as any[];
	const pending = await api.list("/discount", { status: "pending" }).catch(() => null) as any[] | null;
	// Only trusted when the server really filtered (every row it sent is pending); otherwise the statuses on the rows decide.
	if (!pending || pending.some((d) => String(d.status ?? "").trim().toLowerCase() !== "pending")) return all;
	const ids = new Set(pending.map((d) => String(d.id)));
	return all.map((d) => (String(d.status ?? "").trim().toLowerCase() === "pending" && !ids.has(String(d.id)) ? { ...d, status: "closed" } : d));
}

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
	staff_type?: string;
}
// The last person synced for; a pull to refresh does not know who, so it reuses this.
let lastMe: LoginUser | undefined;

let running: Promise<void> | null = null;
// A refresh asked for while another is running (after a write) runs once more when that one ends.
let queued = false;

// Writes that are on their way to the server. A refresh that read the server before a write landed would put the old values back
// over what the person just changed, so a refresh that overlapped a write throws its answer away; the one that follows the write
// (see endWrite) brings the right values.
let pendingWrites = 0;
let writeGen = 0;
export function beginWrite(): void { pendingWrites++; writeGen++; }
// Called when a write has finished, whether the server accepted it or not. The full refresh runs in the background:
// nothing on screen waits for it.
// `full` false is for a write whose own short list the caller reads again: the heavy full refresh (every list, every
// booking) would only make the screen stutter right after the touch.
export function endWrite(full = true): void {
	pendingWrites = Math.max(0, pendingWrites - 1);
	writeGen++;
	if (pendingWrites > 0) return; // the last write to finish starts the refresh
	// A refresh already running overlapped this write and throws its answer away, so it must run again either way.
	if (running) queued = true;
	else if (full) void syncAll().catch(() => {});
}

// Whether the first load of this sign-in has landed. Screens that depend on roles/permissions wait on it.
let hydrated = false;
const listeners = new Set<() => void>();
export const setHydrated = (v: boolean) => { if (hydrated !== v) { hydrated = v; listeners.forEach((l) => l()); } };
export const useHydrated = () => useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, () => hydrated);

// Loads everything the screens show from the server and puts it in the store. Safe to call again (pull to refresh):
// a second call while one is running just waits for it.
export function syncAll(me?: LoginUser): Promise<void> {
	if (me) lastMe = me;
	if (!running) {
		running = doSync(me ?? lastMe).finally(() => {
			running = null;
			if (queued) { queued = false; void syncAll().catch(() => {}); }
		});
	}
	return running;
}

// The short lists that one request can bring back. After a change to one of these, only it is read again (a fraction of a second)
// so the screen shows the change at once; the full refresh then follows in the background.
// Every product of the shop, active or not, as the website lists them. The server reads the active filter as "true" or anything else
// (which means inactive), so the list is asked three ways (as it is, active, inactive) and joined by id: a product one answer
// leaves out still appears. A failed answer is skipped, and the products already on the screen are kept when none came back.
async function fetchProducts(): Promise<any[]> {
	const asked = await Promise.allSettled([api.list("/sale-product"), api.list("/sale-product", { is_active: "true" }), api.list("/sale-product", { is_active: "false" })]);
	const byId = new Map<string, any>();
	for (const r of asked) if (r.status === "fulfilled") for (const row of r.value) byId.set(String(row.id), row);
	if (byId.size === 0 && asked.every((r) => r.status === "rejected")) {
		const why = (asked[0] as PromiseRejectedResult).reason;
		if (!(why instanceof ApiError && (why.status === 403 || why.status === 404))) throw why;
	}
	return [...byId.values()];
}

export type ListKey = "branches" | "staff" | "garmentCategories" | "accessories" | "saleCategories" | "products" | "expenseCategories" | "expenses" | "discounts" | "customers";
// The server decides the tab: a sale customer who has booked is listed under rental, and one registered as both is in both lists.
// So the type follows the list a customer came from, not the "is_sale_customer" flag, which stays set after a booking.
function joinCustomers(rentalCust: any[], saleCust: any[]) {
	const rentalIds = new Set(rentalCust.map((c) => String(c.id)));
	const saleIds = new Set(saleCust.map((c) => String(c.id)));
	return [...rentalCust.map((c) => ({ ...mapCustomer(c), type: "rental" as const, alsoSale: saleIds.has(String(c.id)) })), ...saleCust.filter((c) => !rentalIds.has(String(c.id))).map((c) => ({ ...mapCustomer(c), type: "sale" as const }))];
}
const lists: Record<ListKey, () => Promise<void>> = {
	// Both customer lists, exactly as a full refresh reads them, so the Customers screen always shows the server's current customers.
	customers: async () => {
		const [rental, sale] = await Promise.all([api.list("/customer", { type: "rental" }), api.list("/customer", { type: "sale" })]);
		store.dispatch(customersLoaded(joinCustomers(rental as any[], sale as any[])));
	},
	// The expense rows only (one request, no per-voucher reads): vouchers already on screen keep their details.
	expenses: async () => {
		const rows = (await api.list("/expense")) as any[];
		const s = store.getState().expenses;
		const known = new Map(s.expenses.map((x) => [x.id, x]));
		const next = rows.map((row) => {
			const m = mapExpense(row);
			const old = known.get(m.id);
			return old?.voucher && m.voucher && old.voucher.no === m.voucher.no ? { ...m, voucher: old.voucher } : m;
		});
		store.dispatch(expensesLoaded({ expenses: next, categories: s.categories }));
	},
	discounts: async () => { store.dispatch(discountsLoaded((await fetchDiscounts()).map(mapDiscount))); },
	branches: async () => { store.dispatch(branchesLoaded((await api.list("/branch") as any[]).map(mapBranch))); },
	staff: async () => {
		const rows = (await api.list("/staff")) as any[];
		const me = lastMe;
		const people = rows.map(mapStaff);
		if (me && !people.some((x) => x.id === String(me.id))) people.push(mapStaff({ id: me.id, name: me.name, email: me.email, role_name: me.role_name, staff_type: me.staff_type, branch_id: me.branch_id, max_discount_pct: me.max_discount_pct, is_active: true }));
		store.dispatch(staffRestored(people));
	},
	garmentCategories: async () => {
		const rows = (await api.list("/category", { kind: "garment" })) as any[];
		const s = store.getState().inventory;
		store.dispatch(inventoryLoaded({ garments: s.garments, accessories: s.accessories, categories: rows.map(mapCategory) }));
	},
	accessories: async () => {
		const rows = (await api.list("/accessory")) as any[];
		const s = store.getState().inventory;
		store.dispatch(inventoryLoaded({ garments: s.garments, categories: s.categories, accessories: rows.map(mapAccessory) }));
	},
	saleCategories: async () => {
		const rows = (await api.list("/category", { kind: "sale" })) as any[];
		const s = store.getState().sales;
		store.dispatch(salesLoaded({ products: s.products, sales: s.sales, categories: rows.map(mapSaleCategory) }));
	},
	// Products as the website lists them: every product, active or not. Asked twice (with and without the active filter) and
	// joined by id, so a product the server leaves out of one answer still appears.
	products: async () => {
		const rows = await fetchProducts().catch(() => [] as any[]);
		if (rows.length === 0) return;
		const s = store.getState().sales;
		store.dispatch(salesLoaded({ products: rows.map(mapProduct), sales: s.sales, categories: s.categories }));
	},
	expenseCategories: async () => {
		const rows = (await api.list("/expense-category")) as any[];
		store.dispatch(expensesLoaded({ expenses: store.getState().expenses.expenses, categories: rows.map(mapExpenseCategory) }));
	}
};
export function refreshLists(keys: ListKey[]): Promise<unknown> {
	return Promise.all(keys.map((k) => lists[k]().catch(() => {})));
}

// A list the server sends as `message` (an array, or an object with the rows under data).
const pick = (r: any): any[] => (Array.isArray(r?.message) ? r.message : r?.message?.data ?? r?.data ?? []);

async function doSync(me?: LoginUser) {
	const gen = writeGen;
	const [byModule, settings, branches, staff, rentalCust, saleCust, categories, accessories, garments, bookingRows, enquiryRows, discountRows, expenseRows, expenseCatRows, productRows, saleRows, saleCatRows, transferRows, productTransferRows, reminderRows, movementRows, yearRows, roleRows, alterationRows] = await Promise.all([
		safe(api.get("/permissions/by-employee").then((r) => r.data ?? {}), {}),
		safe(api.get("/setting").then((r) => r.data ?? {}), {}),
		safe(api.list("/branch"), []),
		safe(api.list("/staff"), []),
		safe(api.list("/customer", { type: "rental" }), []),
		safe(api.list("/customer", { type: "sale" }), []),
		safe(api.list("/category", { kind: "garment" }), []),
		safe(api.list("/accessory"), []),
		safe(api.list("/garment", { is_active: "all" }), []),
		safe(api.list("/booking"), []),
		safe(api.list("/enquiry"), []),
		safe(fetchDiscounts(), []),
		safe(api.list("/expense"), []),
		safe(api.list("/expense-category"), []),
		fetchProducts().catch(() => [] as any[]),
		safe(api.list("/sale"), []),
		safe(api.list("/category", { kind: "sale" }), []),
		safe(api.list("/transfer"), []),
		safe(api.list("/product-transfer"), []),
		safe(api.list("/reminder"), []),
		safe(api.list("/stock-movement"), []),
		safe(api.get("/financial-year").then((r) => pick(r)), []),
		safe(api.get("/role").then((r) => pick(r)), []),
		// The alterations on their own: a role that may view Alterations but not Bookings (Tailoring) is served only by this list.
		safe(api.list("/alteration"), [])
	]);
	setRawSettings(settings as Record<string, string>);
	// A sale's lines and payments are in its own record.
	const sales = await pool(saleRows as any[], 8, async (row) => mapSale(row, (await safe(api.get("/sale/" + row.id).then((r) => r.data), null)) ?? undefined));
	// A voucher's details (who authorised it, the payment details, the receipt) are in its own record.
	const expenses = await pool(expenseRows as any[], 8, async (row) => {
		const v = row.voucher_id ? await safe(api.get("/voucher/" + row.voucher_id).then((r) => r.data), null) : null;
		return mapExpense(row, v);
	});
	// Follow-up notes are in each enquiry's own record, so the ones that have been followed up are read one by one.
	const enquiries = await pool(enquiryRows as any[], 8, async (row) => {
		const detail = row.status === "new" ? null : await safe(api.get("/enquiry/" + row.id).then((r) => r.data), null);
		return mapEnquiry(row, detail);
	});

	// Garment lists leave out accessories, so the garments that have some are read one by one.
	const withAcc = (garments as any[]).filter((g) => g.accessory_count > 0);
	const accOf = new Map<number, any[]>();
	await pool(withAcc, 8, async (g) => {
		const d = await safe(api.get("/garment/" + g.id).then((r) => r.data), null);
		if (d) accOf.set(g.id, d.accessories ?? []);
	});
	// A booking's garments, alterations, history and deposit are in its own record; its payments are in its invoice.
	const bookings = await pool(bookingRows as any[], 8, async (row) => {
		const [detail, first] = await Promise.all([
			safe(api.get("/booking/" + row.id).then((r) => r.data), null),
			row.invoice_id ? safe(api.get("/invoice/" + row.invoice_id).then((r) => r.data), null) : Promise.resolve(null)
		]);
		// A list row without the invoice id: the booking's own record names it, so its payments are still read (else paid shows 0).
		const late = !first && !row.invoice_id && (detail as any)?.invoice?.id;
		const inv = late ? await safe(api.get("/invoice/" + late).then((r) => r.data), null) : first;
		return detail ? mapBooking(detail, inv) : null;
	});

	// Bookings the booking list did not give (it is closed to some roles) are built from the alteration list, with their garment and customer.
	const myRole = String(me?.role_id ?? 0);
	// Only for a role that may not view Bookings: for any other role the booking list is the whole truth, and a booking built from
	// alteration rows alone (no invoice, no payments) must never turn up among real ones.
	const mayViewBookings = !!mapPermissions(myRole, byModule as any).perms[myRole]?.Booking?.view;
	const fromAlt = bookingsFromAlterations(mayViewBookings ? [] : (alterationRows as any[]), { bookings: new Set(bookings.filter((b): b is NonNullable<typeof b> => !!b).map((b) => b.id)), garments: new Set((garments as any[]).map((g) => String(g.id))), customers: new Set([...(rentalCust as any[]), ...(saleCust as any[])].map((c) => String(c.id))) }, me?.branch_id != null ? String(me.branch_id) : "");

	// Who is signed in, their role and what it allows.
	const roleId = String(me?.role_id ?? 0);
	const roles: Role[] = (roleRows as any[]).length ? (roleRows as any[]).map(mapRole) : [...new Map([
		...((staff as any[]).map((s) => [String(s.role_id), mapRole({ id: s.role_id, name: s.role_name, is_active: true })] as const)),
		...(me ? [[roleId, mapRole({ id: me.role_id, name: me.role_name, is_active: true })] as const] : [])
	]).values()];
	const { perms, special } = mapPermissions(roleId, byModule as any);
	roles.forEach((r) => { if (!perms[r.id]) { perms[r.id] = {}; special[r.id] = { ...special[roleId] }; Object.keys(special[r.id]).forEach((k) => { (special[r.id] as any)[k] = false; }); } });

	// A write started or finished while this was reading: what was read may be older than the change, so it is not put on screen.
	// (The first load always lands, and the refresh that follows the write brings the rest.)
	if (hydrated && (pendingWrites > 0 || gen !== writeGen)) return;

	const s = store.dispatch;
	s(yearsLoaded((yearRows as any[]).map(mapYear)));
	s(saveSettings(mapSettings(settings as any)));
	s(branchesLoaded((branches as any[]).map(mapBranch)));
	// The signed-in person is always in the list, even when their role may not view staff.
	const people = (staff as any[]).map(mapStaff);
	if (me && !people.some((x) => x.id === String(me.id))) people.push(mapStaff({ id: me.id, name: me.name, email: me.email, role_name: me.role_name, staff_type: me.staff_type, branch_id: me.branch_id, max_discount_pct: me.max_discount_pct, is_active: true }));
	s(staffRestored(people));
	// A role already read on the Roles screen keeps its switches: the refresh must never move them.
	roles.forEach((r) => { if (roleWasRead(r.id)) { perms[r.id] = {}; special[r.id] = {} as any; } });
	s(rolesRestored({ roles, perms, special }));
	const custList = [...joinCustomers(rentalCust as any[], saleCust as any[]), ...fromAlt.customers.map((c) => ({ ...c, alsoSale: false }))];
	s(customersLoaded(custList));
	const mappedGarments = [...(garments as any[]).map((g) => mapGarment(g, accOf.get(g.id) ?? [])), ...fromAlt.garments];
	s(inventoryLoaded({ movements: (movementRows as any[]).map(mapMovement), garments: mappedGarments, categories: (categories as any[]).map(mapCategory), accessories: (accessories as any[]).map(mapAccessory) }));
	// Warm the image cache now, so garment photos are already on the device when a list or detail screen opens.
	const photos = mappedGarments.map((g) => g.image).filter((u): u is string => !!u);
	if (photos.length) Image.prefetch(photos, "memory-disk").catch(() => {});
	s(enquiriesLoaded(enquiries));
	s(expensesLoaded({ expenses, categories: (expenseCatRows as any[]).map(mapExpenseCategory) }));
	s(salesLoaded({ products: (productRows as any[]).length ? (productRows as any[]).map(mapProduct) : store.getState().sales.products, sales, categories: (saleCatRows as any[]).map(mapSaleCategory) }));
	s(transfersLoaded([...(transferRows as any[]).map((t) => mapTransfer(t, "garment")), ...(productTransferRows as any[]).map((t) => mapTransfer(t, "product"))].sort((a, b) => b.date.localeCompare(a.date))));
	s(remindersLoaded((reminderRows as any[]).map(mapReminder)));
	s(discountsLoaded((discountRows as any[]).map(mapDiscount)));
	s(bookingsLoaded([...bookings.filter((b): b is NonNullable<typeof b> => !!b), ...fromAlt.bookings]));
	setHydrated(true);
}

/** Resolves once every write the phone has sent to the server has finished (or after `limit` ms), so what is read next is up to date. */
export async function writesSettled(limit = 10000): Promise<void> {
	const end = Date.now() + limit;
	await new Promise((r) => setTimeout(r, 50)); // lets a write that was just started register
	while (pendingWrites > 0 && Date.now() < end) await new Promise((r) => setTimeout(r, 100));
}
