import { DISCOUNT_REASONS, TODAY } from "@/common/config/appConfig";
import { discountRights } from "@/common/utils/discount";
import { money } from "@/common/utils/format";
import type { AppDispatch, RootState } from "@/store";
import { addCustomer } from "@/modules/customers/store/customerSlice";
import { enquiryConverted } from "@/modules/enquiries/store/enquirySlice";
import { addRequest } from "@/modules/invoices/store/discountSlice";
import { setGarmentStatus, countRental } from "@/modules/inventory/store/inventorySlice";
import { bookingCancelled, bookingCreated, delivered, garmentReturned, markedReady, paymentAdded } from "./bookingSlice";
import { nbTotals } from "../utils/draftMath";
import type { Booking, BookingDraft, Damage } from "../types/booking.types";
import { pendingAlts } from "../utils/bookingMath";
import type { Customer } from "@/modules/customers/types/customer.types";

type Thunk<R = void> = (dispatch: AppDispatch, getState: () => RootState) => R;

export const createBooking = (draft: BookingDraft): Thunk<string> => (dispatch, getState) => {
	const s = getState();
	const cfg = s.settings;
	const branch = s.branches.branches.find((b) => b.id === draft.branch)!;
	const { limit } = discountRights(s.staff.staff, cfg);
	const t = nbTotals(draft, s.inventory.garments, cfg, branch, limit);
	let cust: Customer | undefined = draft.cust.id ? s.customers.customers.find((c) => c.id === draft.cust.id) : undefined;
	if (!cust) {
		const n = s.customers.customers.length + 1;
		cust = { id: "c" + n, code: "UC-C" + String(n).padStart(4, "0"), type: "rental", since: TODAY, notes: [], name: draft.cust.name, phone: draft.cust.phone, email: draft.cust.email, city: draft.cust.city, address: draft.cust.address, idType: draft.cust.idType, idNo: draft.cust.idNo };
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

export const cancelBooking = (id: string, reason: string): Thunk => (dispatch, getState) => {
	const s = getState();
	const b = s.bookings.bookings.find((x) => x.id === id);
	if (!b) return;
	dispatch(bookingCancelled({ id, reason, by: s.settings.user }));
	b.items.forEach((i) => dispatch(setGarmentStatus({ id: i.gid, status: "available" })));
};

export const markReady = (id: string): Thunk<string> => (dispatch, getState) => {
	const s = getState();
	const b = s.bookings.bookings.find((x) => x.id === id);
	if (!b) return "";
	if (pendingAlts(b)) return "Complete the alterations first";
	dispatch(markedReady({ id, by: s.settings.user }));
	b.items.forEach((i) => dispatch(setGarmentStatus({ id: i.gid, status: "ready_to_deliver" })));
	return "";
};

export const recordPayment = (id: string, amt: number, mode: string, ref: string): Thunk => (dispatch, getState) => {
	const by = getState().settings.user;
	dispatch(paymentAdded({ id, payment: { amt, mode, date: TODAY, ref }, label: `Payment ${money(amt)} received (${mode})`, by }));
};

export const deliverBooking = (id: string, deposit: number | null): Thunk => (dispatch, getState) => {
	const s = getState();
	const b = s.bookings.bookings.find((x) => x.id === id);
	if (!b) return;
	dispatch(delivered({ id, date: TODAY, deposit, by: s.settings.user }));
	b.items.forEach((i) => dispatch(setGarmentStatus({ id: i.gid, status: "delivered" })));
};

export const returnGarment = (id: string, gid: string, date: string, damaged: boolean, damage: Damage | null): Thunk => (dispatch, getState) => {
	const s = getState();
	dispatch(garmentReturned({ id, gid, date, damage, lateFeePerDay: s.settings.lateFee, by: s.settings.user }));
	dispatch(setGarmentStatus({ id: gid, status: damaged ? "damaged" : "available" }));
	dispatch(countRental(gid));
};
