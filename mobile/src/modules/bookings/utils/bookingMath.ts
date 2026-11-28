import { TODAY } from "@/common/config/appConfig";
import { addDays, daysBetween, dfmt } from "@/common/utils/format";
import type { Garment } from "@/modules/inventory/types/inventory.types";
import type { AppSettings } from "@/modules/settings/types/settings.types";
import type { Booking, BookingItem } from "../types/booking.types";

/** The garments still on the booking (ones taken off before handover are left out). */
export const activeItems = (b: Booking) => b.items.filter((i) => i.status !== "removed");

export const BUCKETS = ["Today", "Tomorrow", "This week", "Later", "Earlier"] as const;

export const accPrice = (g: Garment, id: string) => g.acc.find((x) => x.id === id)?.price ?? 0;

// The garment's rent (or the price agreed for it on this booking) plus its accessories.
export const baseRent = (it: BookingItem, g: Garment) => it.price ?? g.rent;
export const itemRent = (it: BookingItem, g: Garment) => baseRent(it, g) + it.acc.reduce((s, a) => s + accPrice(g, a), 0);

export const lateOf = (b: Booking, cfg: AppSettings) => {
	const days = b.status === "delivered" ? Math.max(0, daysBetween(b.ret, TODAY)) : 0;
	return { days, fee: days * cfg.lateFee };
};

export const isOverdue = (b: Booking, cfg: AppSettings) => lateOf(b, cfg).days > 0;

export const effStatus = (b: Booking, cfg: AppSettings) => (isOverdue(b, cfg) ? "overdue" : b.status);

export const rentalOf = (b: Booking, garments: Garment[]) =>
	b.items.filter((i) => i.status !== "removed").reduce((s, i) => s + itemRent(i, garments.find((g) => g.id === i.gid)!), 0);

export const paidOf = (b: Booking) => (b.invoice ? b.invoice.payments.reduce((s, p) => s + p.amt, 0) : 0);

export const invTotal = (b: Booking) => (b.invoice ? b.invoice.total + (b.invoice.lateFee ?? 0) + (b.invoice.damage ?? 0) : 0);

export const balOf = (b: Booking) => (b.invoice && b.invoice.status !== "cancelled" ? Math.max(0, invTotal(b) - paidOf(b)) : 0);

export const payStatus = (b: Booking) => {
	if (!b.invoice || b.invoice.status === "cancelled") return "-";
	const p = paidOf(b);
	return p >= invTotal(b) ? "paid" : p > 0 ? "partial" : "pending";
};

export const altsOf = (b: Booking) => b.items.filter((i) => i.alt && i.status !== "removed");

export const pendingAlts = (b: Booking) => altsOf(b).filter((i) => i.alt!.status !== "completed").length;

export const bkBucket = (b: Booking) =>
	b.pickup === TODAY ? "Today" : b.pickup === addDays(TODAY, 1) ? "Tomorrow" : b.pickup < TODAY ? "Earlier" : b.pickup <= addDays(TODAY, 7) ? "This week" : "Later";

export const searchText = (b: Booking, name: string, phone: string) => (b.id + name + phone).toLowerCase();

export function stepsOf(b: Booking, garments: Garment[]) {
	void garments;
	const inv = b.invoice && b.invoice.status !== "cancelled" ? b.invoice : null;
	const adv = !!inv && paidOf(b) >= inv.advance;
	const del = b.status === "delivered" || b.status === "returned";
	const readyDone = b.status === "ready_to_deliver" || del;
	const pend = pendingAlts(b);
	const invHint = inv ? (balOf(b) <= 0 && inv.total > 0 ? "Paid in full" : adv ? "Advance paid" : "Advance pending") : "Not billed";
	const steps = [
		{ label: "Booked", hint: dfmt(b.booked), done: true },
		{ label: "Invoice and advance", hint: invHint, done: !!inv },
		...(altsOf(b).length ? [{ label: "Alterations", hint: pend ? `${pend} pending` : "All completed", done: pend === 0 || readyDone }] : []),
		{ label: "Ready to deliver", hint: "", done: readyDone },
		{ label: "Picked up", hint: "", done: del },
		{ label: "Returned", hint: "", done: b.status === "returned" }
	];
	return { steps, inv, adv, pend, cur: steps.findIndex((s) => !s.done) };
}
