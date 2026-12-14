import { TODAY, todayLocal } from "@/common/config/appConfig";
import { alterationStatusOnServer, cancelOnServer, deliverOnServer, verifyOnServer, itemAccessoriesOnServer, itemExchangeOnServer, itemPriceOnServer, itemRemoveOnServer, itemsAddOnServer, markReadyOnServer, paymentOnServer, returnOnServer, type ReturnPayment, type ReturnResult } from "@/common/api/writes";
import { discountRights } from "@/common/utils/discount";
import { specialAllowed } from "@/common/utils/permissions";
import { dfmt, money, nowStamp } from "@/common/utils/format";
import type { AppDispatch, RootState } from "@/store";
import { addCustomer, updateCustomer } from "@/modules/customers/store/customerSlice";
import { enquiryConverted } from "@/modules/enquiries/store/enquirySlice";
import { addRequest } from "@/modules/invoices/store/discountSlice";
import { setGarmentStatus, countRental } from "@/modules/inventory/store/inventorySlice";
import { alterationStatusSet, deliveryVerified, verificationCleared, bookingCancelled, bookingCreated, bookingItemsChanged, delivered, garmentReturned, markedReady, paymentAdded } from "./bookingSlice";
import { nbTotals } from "../utils/draftMath";
import type { AlterationInput, Booking, BookingDraft, BookingItem, Damage } from "../types/booking.types";
import { HOLDING, activeItems, balOf, baseRent, canBook, itemRent, lateRulesOf, pendingAlts } from "../utils/bookingMath";
import type { GarmentStatus } from "@/modules/inventory/types/inventory.types";
import type { Customer } from "@/modules/customers/types/customer.types";

// The staff types of Settings, and the roles that make them up.
import { staffTypeOf } from "@/modules/staff/utils/staffTypes";
const LIVE = HOLDING;

// A garment can be on several bookings over different days, so its status follows what is happening to it now: a new booking only
// marks it booked if it was free, and when a booking lets go of it the status falls back to the next booking that holds it.
function claim(dispatch: AppDispatch, getState: () => RootState, gid: string, status: GarmentStatus, from: GarmentStatus[] = ["available", "returned"]) {
	const g = getState().inventory.garments.find((x) => x.id === gid);
	if (g && from.includes(g.status)) dispatch(setGarmentStatus({ id: gid, status }));
}

function release(dispatch: AppDispatch, getState: () => RootState, gid: string) {
	const s = getState();
	const g = s.inventory.garments.find((x) => x.id === gid);
	if (!g || !(["available", "returned", "booked", "ready_to_deliver", "delivered"] as GarmentStatus[]).includes(g.status)) return;
	const next = s.bookings.bookings.filter((b) => LIVE.includes(b.status) && b.items.some((i) => i.gid === gid && i.status !== "removed" && !i.returnedAt)).sort((a, b) => a.pickup.localeCompare(b.pickup))[0];
	dispatch(setGarmentStatus({ id: gid, status: next ? (next.status as GarmentStatus) : "available" }));
}

/** Who a bulk booking goes to: among the active staff of the chosen type at the branch, the one with the fewest open bookings, or the one longest without a booking. */
function pickBulkStaff(s: RootState, branch: string): string {
	const cfg = s.settings;
	// Active staff of the chosen type at the branch who are eligible for automatic assignment (the staff form's switch).
	const pool = s.staff.staff.filter((x) => x.active && x.branch === branch && x.autoAssign !== false && x.role !== "Super Admin" && x.role !== "Admin" && staffTypeOf(x) === cfg.bulkStaffType);
	const list = s.bookings.bookings;
	const score = (name: string) => (cfg.bulkRule === "round_robin" ? (() => { const i = list.findIndex((b) => b.staff === name); return i < 0 ? Number.MAX_SAFE_INTEGER : i; })() : list.filter((b) => b.staff === name && LIVE.includes(b.status)).length);
	// round robin: the larger the index, the longer ago; least open: the smaller the count. Ties keep the order of the staff list.
	const best = pool.slice().sort((a, b) => (cfg.bulkRule === "round_robin" ? score(b.name) - score(a.name) : score(a.name) - score(b.name)))[0];
	return best?.name ?? "";
}

type Thunk<R = void> = (dispatch: AppDispatch, getState: () => RootState) => R;

export const createBooking = (draft: BookingDraft): Thunk<string> => (dispatch, getState) => {
	const s = getState();
	const cfg = s.settings;
	const branch = s.branches.branches.find((b) => b.id === draft.branch)!;
	const { limit } = discountRights(s.staff.staff, cfg);
	const t = nbTotals(draft, s.inventory.garments, cfg, branch, limit);
	let cust: Customer | undefined = (draft.cust.id ? s.customers.customers.find((c) => c.id === draft.cust.id) : undefined) ?? s.customers.customers.find((c) => c.phone === draft.cust.phone);
	// A sale customer who books becomes a rental customer (the website does the same).
	if (cust && cust.type === "sale") { cust = { ...cust, type: "rental" }; dispatch(updateCustomer(cust)); }
	if (!cust) {
		const n = s.customers.customers.length + 1;
		cust = { id: "c" + n, code: "UC-C" + String(n).padStart(4, "0"), type: "rental", branch: draft.branch, since: TODAY, notes: [], name: draft.cust.name, phone: draft.cust.phone, email: draft.cust.email, city: draft.cust.city, address: draft.cust.address, pincode: draft.cust.pincode, idType: draft.cust.idType, idNo: draft.cust.idNo };
		dispatch(addCustomer(cust));
	}
	const bulk = cfg.bulkThreshold > 0 && draft.items.length >= cfg.bulkThreshold;
	const staffName = (bulk ? pickBulkStaff(s, draft.branch) : "") || draft.staff;
	const num = s.bookings.seq;
	const id = "BK-" + num;
	const invNo = "INV-" + (num + 1973);
	const user = cfg.user;
	const at = `${TODAY} ${new Date().toTimeString().slice(0, 5)}`;
	const payments = draft.pays.filter((p) => +p.amt > 0).map((p) => ({ amt: +p.amt, mode: p.mode, date: TODAY, ref: p.ref || p.bank || "", type: "advance" as const, by: user, at }));
	const booking: Booking = {
		id,
		cust: cust.id,
		branch: draft.branch,
		items: draft.items.map((it) => {
			const g = s.inventory.garments.find((x) => x.id === it.gid);
			const mk = (a: AlterationInput, prefix = "") => ({ loc: prefix + a.loc, req: a.req, desc: a.desc, tailor: a.tailor, due: a.due, status: "pending" as const });
			const alts = [
				...(it.alt.on ? [mk(it.alt)] : []),
				...(it.extra ?? []).filter((a) => a.on).map((a) => mk(a)),
				...Object.entries(it.accAlt ?? {}).filter(([aid, a]) => a.on && it.acc.includes(aid)).map(([aid, a]) => mk(a, (g?.acc.find((x) => x.id === aid)?.name ?? "Accessory") + " - "))
			];
			return { gid: it.gid, acc: it.acc.slice(), alt: alts[0] ?? null, ...(alts.length > 1 ? { more: alts.slice(1) } : {}), deliveredAt: null, returnedAt: null, status: "active" as const };
		}),
		booked: TODAY,
		pickup: draft.pickup,
		ptime: draft.ptime,
		ret: draft.ret,
		actual: null,
		status: "booked",
		bulk,
		staff: staffName,
		handledBy: user,
		notes: draft.notes,
		handovers: [],
		damages: [],
		history: [["Booking created" + (bulk ? ` (bulk, assigned to ${staffName || "no one"})` : ""), at, user], ["Invoice " + invNo + " created", at, user], ...payments.map((p) => [`Payment ${money(p.amt)} received (${p.mode})`, at, user] as [string, string, string])],
		deposit: t.depPct > 0 ? { required: +draft.deposit || t.depDefault, collected: 0, late: 0, damage: 0, status: "collected" } : null,
		invoice: { no: invNo, status: "active", sub: t.sub, discount: t.d, tax: t.tax, total: t.total, advance: t.req, date: TODAY, payments, by: user }
	};
	dispatch(bookingCreated(booking));
	draft.items.forEach((it) => claim(dispatch, getState, it.gid, "booked"));
	// A discount above the person's limit is not on the bill; it waits as a request for a manager to approve.
	if (t.pend) { const me = discountRights(s.staff.staff, s.settings); dispatch(addRequest({ id: "d" + Date.now(), invoice: invNo, cust: cust.name, pct: t.pend.pct, amount: t.pend.amount, type: draft.discMode, by: user, role: me.role, limit: me.limit, category: draft.discCat, reason: draft.discReason.trim(), careOf: draft.discCare.trim(), at: nowStamp(), status: "pending" })); }
	if (draft.enquiry) dispatch(enquiryConverted({ code: draft.enquiry, booking: id }));
	return id;
};

// Cancelling releases the garments still on the booking, cancels the invoice (the rental advance is not refunded) and refunds
// any security deposit that was collected, in full, by the mode chosen.
export const cancelBooking = (id: string, reason: string, refund?: { mode: string; bank: string }): Thunk => (dispatch, getState) => {
	const s = getState();
	const b = s.bookings.bookings.find((x) => x.id === id);
	if (!b) return;
	const collected = b.deposit?.collected ?? 0;
	dispatch(bookingCancelled({ id, reason, by: s.settings.user, refund: collected > 0 && refund ? { amount: collected, ...refund } : undefined }));
	activeItems(b).forEach((i) => release(dispatch, getState, i.gid));
	cancelOnServer(id, reason, refund?.mode);
};

// ---- Changing the garments of a booking (only before it is handed over) ----
// Every change needs a reason, is written to the timeline and bills the invoice again for the new garments.
const OPEN = ["booked", "ready_to_deliver"];
const reasonError = (reason: string) => (reason.trim() ? "" : "Enter the reason for the change");

function context(getState: () => RootState, id: string) {
	const s = getState();
	const b = s.bookings.bookings.find((x) => x.id === id);
	const garments = s.inventory.garments;
	const gOf = (gid: string) => garments.find((g) => g.id === gid);
	const subOf = (items: BookingItem[]) => items.filter((i) => i.status !== "removed").reduce((t, i) => t + itemRent(i, gOf(i.gid)!), 0);
	return { s, b, gOf, subOf, by: s.settings.user, isManager: specialAllowed(s.staff.staff, s.staff.roles, s.staff.special, s.settings.userId, "authorize_booking_removal") };
}

function apply(dispatch: AppDispatch, getState: () => RootState, id: string, items: BookingItem[], text: string) {
	const { s, subOf, by } = context(getState, id);
	dispatch(bookingItemsChanged({ id, items, sub: subOf(items), taxPct: s.settings.tax, advancePct: s.settings.advance, text, by }));
}

/** The price agreed for a garment can be raised, never lowered below what it was booked at. */
export const setItemPrice = (id: string, gid: string, rent: number, reason: string): Thunk<string> => (dispatch, getState) => {
	const { b, gOf } = context(getState, id);
	const it = b?.items.find((i) => i.gid === gid && i.status !== "removed");
	const g = gOf(gid);
	if (!b || !it || !g) return "Garment not found";
	if (!OPEN.includes(b.status)) return "Prices can be changed only before the booking is handed over";
	const min = baseRent(it, g);
	if (!(rent >= min)) return "The rent cannot be lower than the booked price of ₹" + min;
	if (rent === min) return "Enter a higher rent to change the price";
	const why = reasonError(reason);
	if (why) return why;
	apply(dispatch, getState, id, b.items.map((x) => (x === it ? { ...x, price: rent } : x)), `Rent of ${g.name} changed from ${money(min)} to ${money(rent)}: ${reason.trim()}`);
	itemPriceOnServer(id, gid, rent, reason);
	return "";
};

export const setItemAccessories = (id: string, gid: string, acc: string[], reason: string): Thunk<string> => (dispatch, getState) => {
	const { b, gOf } = context(getState, id);
	const it = b?.items.find((i) => i.gid === gid && i.status !== "removed");
	const g = gOf(gid);
	if (!b || !it || !g) return "Garment not found";
	if (!OPEN.includes(b.status)) return "Accessories can be changed only before the booking is handed over";
	if (acc.length === it.acc.length && [...acc].sort().join() === [...it.acc].sort().join()) return "Nothing changed";
	// The reason is optional here, as on the website.
	apply(dispatch, getState, id, b.items.map((x) => (x === it ? { ...x, acc } : x)), `Accessories of ${g.name} changed${reason.trim() ? ": " + reason.trim() : ""}`);
	itemAccessoriesOnServer(id, gid, acc, reason);
	return "";
};

/** Swaps a garment for another available one of the same branch. The new garment is billed at the higher of the two rents. */
export const exchangeItem = (id: string, oldGid: string, newGid: string, reason: string, acc: string[] = []): Thunk<string> => (dispatch, getState) => {
	const { s, b, gOf } = context(getState, id);
	const it = b?.items.find((i) => i.gid === oldGid && i.status !== "removed");
	const oldG = gOf(oldGid);
	const newG = gOf(newGid);
	if (!b || !it || !oldG || !newG) return "Garment not found";
	if (!OPEN.includes(b.status)) return "Garments can be exchanged only before the booking is handed over";
	if (newG.branch !== b.branch || !canBook(newG, b.pickup, b.ret, s.bookings.bookings, s.settings.bufferDays, b.id)) return "That garment is not available at this branch for these dates";
	const why = reasonError(reason);
	if (why) return why;
	const rent = Math.max(baseRent(it, oldG), newG.rent);
	const swapped: BookingItem = { gid: newGid, acc, alt: null, deliveredAt: null, returnedAt: null, status: "active", ...(rent !== newG.rent ? { price: rent } : {}) };
	apply(dispatch, getState, id, b.items.map((x) => (x === it ? swapped : x)), `${oldG.name} exchanged for ${newG.name} (billed ${money(rent)}): ${reason.trim()}`);
	release(dispatch, getState, oldGid);
	claim(dispatch, getState, newGid, b.status === "ready_to_deliver" ? "ready_to_deliver" : "booked");
	itemExchangeOnServer(id, oldGid, newGid, reason, acc);
	return "";
};

export const addBookingItems = (id: string, gids: string[], reason: string, acc: Record<string, string[]> = {}): Thunk<string> => (dispatch, getState) => {
	const { s, b, gOf } = context(getState, id);
	if (!b) return "Booking not found";
	if (!OPEN.includes(b.status)) return "Garments can be added only before the booking is handed over";
	if (!gids.length) return "Pick at least one garment";
	if (gids.some((gid) => { const g = gOf(gid); return !g || g.branch !== b.branch || !canBook(g, b.pickup, b.ret, s.bookings.bookings, s.settings.bufferDays, b.id); })) return "A chosen garment is no longer available for these dates";
	const added: BookingItem[] = gids.map((gid) => ({ gid, acc: acc[gid] ?? [], alt: null, deliveredAt: null, returnedAt: null, status: "active" }));
	apply(dispatch, getState, id, [...b.items, ...added], `Added ${gids.map((g) => gOf(g)!.name).join(", ")}${reason.trim() ? ": " + reason.trim() : ""}`);
	gids.forEach((gid) => claim(dispatch, getState, gid, b.status === "ready_to_deliver" ? "ready_to_deliver" : "booked"));
	itemsAddOnServer(id, gids, acc);
	return "";
};

/** A garment can be taken off while the booking is open, never the last one, and only a manager may authorise it. */
export const removeBookingItem = (id: string, gid: string, reason: string): Thunk<string> => (dispatch, getState) => {
	const { b, gOf, isManager } = context(getState, id);
	const it = b?.items.find((i) => i.gid === gid && i.status !== "removed");
	const g = gOf(gid);
	if (!b || !it || !g) return "Garment not found";
	if (!OPEN.includes(b.status)) return "Garments can be removed only before the booking is handed over";
	if (b.items.filter((i) => i.status !== "removed").length <= 1) return "A booking must keep at least one garment. Cancel the booking instead";
	if (!isManager) return "Your role may not authorise removing a garment";
	const why = reasonError(reason);
	if (why) return why;
	apply(dispatch, getState, id, b.items.map((x) => (x === it ? { ...x, status: "removed" as const } : x)), `Removed ${g.name}: ${reason.trim()}`);
	release(dispatch, getState, gid);
	itemRemoveOnServer(id, gid, reason);
	return "";
};

const markReadyLocal = (id: string): Thunk<string> => (dispatch, getState) => {
	const s = getState();
	const b = s.bookings.bookings.find((x) => x.id === id);
	if (!b) return "";
	if (pendingAlts(b)) return "Complete the alterations first";
	if (b.status !== "booked") return "Only a booked order can be marked ready";
	if (b.pickup > todayLocal() && !specialAllowed(s.staff.staff, s.staff.roles, s.staff.special, s.settings.userId, "override_early_delivery")) return "The pickup date is " + dfmt(b.pickup) + ". Marking it ready before then needs the 'can override early delivery' permission";
	dispatch(markedReady({ id, by: s.settings.user }));
	activeItems(b).forEach((i) => claim(dispatch, getState, i.gid, "ready_to_deliver", ["booked", "available", "returned"]));
	return "";
};

export const markReady = (id: string): Thunk<string> => (dispatch, getState) => {
	const why = markReadyLocal(id)(dispatch, getState);
	if (!why) markReadyOnServer(id);
	return why;
};

// Starts work on one alteration of a booking, or completes one. Completing the last pending alteration of a booked order makes the
// booking ready to deliver by itself, as on the website. Returns the message to show.
export const setAlterationStatus = (id: string, gid: string, index: number, to: "in_progress" | "completed"): Thunk<string> => (dispatch, getState) => {
	const before = getState().bookings.bookings.find((x) => x.id === id);
	if (!before) return "";
	dispatch(alterationStatusSet({ id, gid, index, to, by: getState().settings.user }));
	if (to === "in_progress") { alterationStatusOnServer(id, gid, index, to); }
	if (to === "in_progress") return "Work started";
	const b = getState().bookings.bookings.find((x) => x.id === id)!;
	if (b.status === "booked" && !pendingAlts(b) && !markReadyLocal(id)(dispatch, getState)) { alterationStatusOnServer(id, gid, index, to); return "Marked completed. The booking is now ready to deliver"; }
	alterationStatusOnServer(id, gid, index, to);
	return "Marked completed";
};

export const recordPayment = (id: string, amt: number, mode: string, ref: string, bank = "", reference = ref): Thunk => (dispatch, getState) => {
	const by = getState().settings.user;
	dispatch(paymentAdded({ id, payment: { amt, mode, date: TODAY, ref, type: "payment", by, at: nowStamp() }, label: `Payment ${money(amt)} received (${mode})`, by }));
	paymentOnServer(id, amt, mode, reference, bank);
};

// Step 1: the garments are scanned and checked. The booking stays ready to deliver.
export const verifyDelivery = (id: string, deposit: number | null, via?: { mode: string; bank: string; ref: string }): Thunk => (dispatch, getState) => {
	const s = getState();
	const b = s.bookings.bookings.find((x) => x.id === id);
	if (!b || b.status !== "ready_to_deliver") return;
	dispatch(deliveryVerified({ id, deposit, via, by: s.settings.user }));
	// The server verifies the garments now (as on the website); if it refuses, the verification is undone.
	void verifyOnServer(id, deposit, via ? { mode: via.mode, ref: via.ref, bank: via.bank } : undefined).then((ok) => { if (!ok) dispatch(verificationCleared(id)); });
};

// Step 2, run when the pickup handover is confirmed: only now are the garments marked Delivered.
export const deliverBooking = (id: string, deposit: number | null, via?: { mode: string; bank: string; ref: string }, handover?: Parameters<typeof deliverOnServer>[1]): Thunk => (dispatch, getState) => {
	const s = getState();
	const b = s.bookings.bookings.find((x) => x.id === id);
	if (!b || b.status !== "ready_to_deliver") return;
	dispatch(delivered({ id, date: TODAY, deposit, by: s.settings.user, via }));
	activeItems(b).forEach((i) => dispatch(setGarmentStatus({ id: i.gid, status: "delivered" })));
	if (handover) deliverOnServer(id, handover);
};

// The server decides first: it refuses a return while money is owing (and says how much), and then nothing changes on the phone, so the
// person stays on the inspect sheet to collect it. Only an accepted return is applied on screen.
export const returnGarment = (id: string, gid: string, date: string, damaged: boolean, damage: Damage | null, payments?: ReturnPayment[]): Thunk<Promise<ReturnResult & { owing?: number }>> => async (dispatch, getState) => {
	const result = await returnOnServer(id, gid, date, damage, !damaged, payments);
	if (!result.ok) return result;
	const s = getState();
	dispatch(garmentReturned({ id, gid, date, damage, late: lateRulesOf(s.settings), by: s.settings.user, paid: payments?.map((p) => ({ amount: p.amount, mode: p.mode, reference: p.reference })) }));
	if (damaged) dispatch(setGarmentStatus({ id: gid, status: "damaged" }));
	else release(dispatch, getState, gid);
	dispatch(countRental(gid));
	// A server that accepted the return without payment leaves what is owing on the invoice: the caller must go on to collect it.
	return { ...result, owing: balOf(getState().bookings.bookings.find((x) => x.id === id)!) };
};
