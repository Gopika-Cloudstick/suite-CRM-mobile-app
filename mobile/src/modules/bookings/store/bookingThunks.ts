import { DISCOUNT_REASONS, TODAY } from "@/common/config/appConfig";
import { discountRights } from "@/common/utils/discount";
import { money } from "@/common/utils/format";
import type { AppDispatch, RootState } from "@/store";
import { addCustomer } from "@/modules/customers/store/customerSlice";
import { enquiryConverted } from "@/modules/enquiries/store/enquirySlice";
import { addRequest } from "@/modules/invoices/store/discountSlice";
import { setGarmentStatus, countRental } from "@/modules/inventory/store/inventorySlice";
import { bookingCancelled, bookingCreated, bookingItemsChanged, delivered, garmentReturned, markedReady, paymentAdded } from "./bookingSlice";
import { nbTotals } from "../utils/draftMath";
import type { Booking, BookingDraft, BookingItem, Damage } from "../types/booking.types";
import { activeItems, baseRent, itemRent, pendingAlts } from "../utils/bookingMath";
import type { Customer } from "@/modules/customers/types/customer.types";

type Thunk<R = void> = (dispatch: AppDispatch, getState: () => RootState) => R;

export const createBooking = (draft: BookingDraft): Thunk<string> => (dispatch, getState) => {
	const s = getState();
	const cfg = s.settings;
	const branch = s.branches.branches.find((b) => b.id === draft.branch)!;
	const { limit } = discountRights(s.staff.staff, cfg);
	const t = nbTotals(draft, s.inventory.garments, cfg, branch, limit);
	let cust: Customer | undefined = (draft.cust.id ? s.customers.customers.find((c) => c.id === draft.cust.id) : undefined) ?? s.customers.customers.find((c) => c.phone === draft.cust.phone && c.type === "rental");
	if (!cust) {
		const n = s.customers.customers.length + 1;
		cust = { id: "c" + n, code: "UC-C" + String(n).padStart(4, "0"), type: "rental", branch: draft.branch, since: TODAY, notes: [], name: draft.cust.name, phone: draft.cust.phone, email: draft.cust.email, city: draft.cust.city, address: draft.cust.address, idType: draft.cust.idType, idNo: draft.cust.idNo };
		dispatch(addCustomer(cust));
	}
	const num = s.bookings.seq;
	const id = "BK-" + num;
	const invNo = "INV-" + (num + 1973);
	const user = cfg.user;
	const at = `${TODAY} ${new Date().toTimeString().slice(0, 5)}`;
	const payments = draft.pays.filter((p) => +p.amt > 0).map((p) => ({ amt: +p.amt, mode: p.mode, date: TODAY, ref: p.ref || p.bank || "" }));
	const booking: Booking = {
		id,
		cust: cust.id,
		branch: draft.branch,
		items: draft.items.map((it) => ({ gid: it.gid, acc: it.acc.slice(), alt: it.alt.on ? { loc: it.alt.loc, req: it.alt.req, desc: it.alt.desc, tailor: it.alt.tailor, due: it.alt.due, status: "pending" } : null, deliveredAt: null, returnedAt: null, status: "active" })),
		booked: TODAY,
		pickup: draft.pickup,
		ptime: draft.ptime,
		ret: draft.ret,
		actual: null,
		status: "booked",
		bulk: draft.items.length >= 5,
		staff: draft.staff,
		handledBy: user,
		notes: draft.notes,
		handovers: [],
		damages: [],
		history: [["Booking created", at, user], ["Invoice " + invNo + " created", at, user], ...payments.map((p) => [`Payment ${money(p.amt)} received (${p.mode})`, at, user] as [string, string, string])],
		deposit: cfg.deposit && branch.deposit ? { required: +draft.deposit || t.depDefault, collected: 0, late: 0, damage: 0, status: "collected" } : null,
		invoice: { no: invNo, status: "active", sub: t.sub, discount: t.d, tax: t.tax, total: t.total, advance: t.req, date: TODAY, payments }
	};
	dispatch(bookingCreated(booking));
	draft.items.forEach((it) => dispatch(setGarmentStatus({ id: it.gid, status: "booked" })));
	// A discount above the person's limit is not on the bill; it waits as a request for a manager to approve.
	if (t.pend) dispatch(addRequest({ id: "d" + Date.now(), invoice: invNo, cust: cust.name, pct: t.pend.pct, amount: t.pend.amount, by: user, reason: (DISCOUNT_REASONS.find((r) => r[0] === draft.discCat)?.[1] ?? "Discount") + (draft.discReason ? ": " + draft.discReason : ""), status: "pending" }));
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
	activeItems(b).forEach((i) => dispatch(setGarmentStatus({ id: i.gid, status: "available" })));
};

// ---- Changing the garments of a booking (only before it is handed over) ----
// Every change needs a reason, is written to the timeline and bills the invoice again for the new garments.
const MANAGER_ROLES = ["Super Admin", "Admin", "Branch manager"];
const OPEN = ["booked", "ready_to_deliver"];
const reasonError = (reason: string) => (reason.trim() ? "" : "Enter the reason for the change");

function context(getState: () => RootState, id: string) {
	const s = getState();
	const b = s.bookings.bookings.find((x) => x.id === id);
	const garments = s.inventory.garments;
	const gOf = (gid: string) => garments.find((g) => g.id === gid);
	const subOf = (items: BookingItem[]) => items.filter((i) => i.status !== "removed").reduce((t, i) => t + itemRent(i, gOf(i.gid)!), 0);
	const me = s.staff.staff.find((x) => x.id === s.settings.userId);
	return { s, b, gOf, subOf, by: s.settings.user, isManager: MANAGER_ROLES.includes(me?.role ?? "") };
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
	return "";
};

export const setItemAccessories = (id: string, gid: string, acc: string[], reason: string): Thunk<string> => (dispatch, getState) => {
	const { b, gOf } = context(getState, id);
	const it = b?.items.find((i) => i.gid === gid && i.status !== "removed");
	const g = gOf(gid);
	if (!b || !it || !g) return "Garment not found";
	if (!OPEN.includes(b.status)) return "Accessories can be changed only before the booking is handed over";
	if (acc.length === it.acc.length && acc.every((a) => it.acc.includes(a))) return "Nothing changed";
	const why = reasonError(reason);
	if (why) return why;
	apply(dispatch, getState, id, b.items.map((x) => (x === it ? { ...x, acc } : x)), `Accessories of ${g.name} changed: ${reason.trim()}`);
	return "";
};

/** Swaps a garment for another available one of the same branch. The new garment is billed at the higher of the two rents. */
export const exchangeItem = (id: string, oldGid: string, newGid: string, reason: string): Thunk<string> => (dispatch, getState) => {
	const { b, gOf } = context(getState, id);
	const it = b?.items.find((i) => i.gid === oldGid && i.status !== "removed");
	const oldG = gOf(oldGid);
	const newG = gOf(newGid);
	if (!b || !it || !oldG || !newG) return "Garment not found";
	if (!OPEN.includes(b.status)) return "Garments can be exchanged only before the booking is handed over";
	if (newG.status !== "available" || newG.branch !== b.branch) return "That garment is not available at this branch";
	const why = reasonError(reason);
	if (why) return why;
	const rent = Math.max(baseRent(it, oldG), newG.rent);
	const swapped: BookingItem = { gid: newGid, acc: [], alt: null, deliveredAt: null, returnedAt: null, status: "active", ...(rent !== newG.rent ? { price: rent } : {}) };
	apply(dispatch, getState, id, b.items.map((x) => (x === it ? swapped : x)), `${oldG.name} exchanged for ${newG.name} (billed ${money(rent)}): ${reason.trim()}`);
	dispatch(setGarmentStatus({ id: oldGid, status: "available" }));
	dispatch(setGarmentStatus({ id: newGid, status: b.status === "ready_to_deliver" ? "ready_to_deliver" : "booked" }));
	return "";
};

export const addBookingItems = (id: string, gids: string[], reason: string): Thunk<string> => (dispatch, getState) => {
	const { b, gOf } = context(getState, id);
	if (!b) return "Booking not found";
	if (!OPEN.includes(b.status)) return "Garments can be added only before the booking is handed over";
	if (!gids.length) return "Pick at least one garment";
	if (gids.some((gid) => gOf(gid)?.status !== "available" || gOf(gid)?.branch !== b.branch)) return "A chosen garment is no longer available";
	const why = reasonError(reason);
	if (why) return why;
	const added: BookingItem[] = gids.map((gid) => ({ gid, acc: [], alt: null, deliveredAt: null, returnedAt: null, status: "active" }));
	apply(dispatch, getState, id, [...b.items, ...added], `Added ${gids.map((g) => gOf(g)!.name).join(", ")}: ${reason.trim()}`);
	gids.forEach((gid) => dispatch(setGarmentStatus({ id: gid, status: b.status === "ready_to_deliver" ? "ready_to_deliver" : "booked" })));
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
	if (!isManager) return "Only a branch manager or admin can authorise removing a garment";
	const why = reasonError(reason);
	if (why) return why;
	apply(dispatch, getState, id, b.items.map((x) => (x === it ? { ...x, status: "removed" as const } : x)), `Removed ${g.name}: ${reason.trim()}`);
	dispatch(setGarmentStatus({ id: gid, status: "available" }));
	return "";
};

export const markReady = (id: string): Thunk<string> => (dispatch, getState) => {
	const s = getState();
	const b = s.bookings.bookings.find((x) => x.id === id);
	if (!b) return "";
	if (pendingAlts(b)) return "Complete the alterations first";
	if (b.status !== "booked") return "Only a booked order can be marked ready";
	dispatch(markedReady({ id, by: s.settings.user }));
	activeItems(b).forEach((i) => dispatch(setGarmentStatus({ id: i.gid, status: "ready_to_deliver" })));
	return "";
};

export const recordPayment = (id: string, amt: number, mode: string, ref: string): Thunk => (dispatch, getState) => {
	const by = getState().settings.user;
	dispatch(paymentAdded({ id, payment: { amt, mode, date: TODAY, ref }, label: `Payment ${money(amt)} received (${mode})`, by }));
};

export const deliverBooking = (id: string, deposit: number | null): Thunk => (dispatch, getState) => {
	const s = getState();
	const b = s.bookings.bookings.find((x) => x.id === id);
	if (!b || b.status !== "ready_to_deliver") return;
	dispatch(delivered({ id, date: TODAY, deposit, by: s.settings.user }));
	activeItems(b).forEach((i) => dispatch(setGarmentStatus({ id: i.gid, status: "delivered" })));
};

export const returnGarment = (id: string, gid: string, date: string, damaged: boolean, damage: Damage | null): Thunk => (dispatch, getState) => {
	const s = getState();
	dispatch(garmentReturned({ id, gid, date, damage, lateFeePerDay: s.settings.lateFee, by: s.settings.user }));
	dispatch(setGarmentStatus({ id: gid, status: damaged ? "damaged" : "available" }));
	dispatch(countRental(gid));
};
