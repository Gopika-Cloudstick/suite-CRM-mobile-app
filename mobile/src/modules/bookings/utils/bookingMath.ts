import { TODAY } from "@/common/config/appConfig";
import { round2 } from "@/common/utils/discount";
import { addDays, daysBetween, dfmt } from "@/common/utils/format";
import type { Garment } from "@/modules/inventory/types/inventory.types";
import type { AppSettings } from "@/modules/settings/types/settings.types";
import type { Branch } from "@/modules/branches/types/branch.types";
import type { Alteration, AlterationStatus, Booking, BookingItem } from "../types/booking.types";

/** The garments still on the booking (ones taken off before handover are left out). */
export const activeItems = (b: Booking) => b.items.filter((i) => i.status !== "removed");

/**
 * The security deposit percentage a branch asks for, the way the website works it out: only when the deposit is switched on in
 * Settings AND the branch collects it, and it is the branch's own percentage (there is no fallback to the general one).
 * 0 means no deposit is asked for on new bookings.
 */
// Each branch decides this for itself: switching it on or off in one branch never changes another.
export const depositPctOf = (branch: Branch | undefined, _cfg?: AppSettings) => (branch?.deposit ? Number(branch.depositPct) || 0 : 0);

/**
 * Whether a booking's deposit is relevant. With its own branch's deposit switched on, every booking that has one. Switched off, only a booking
 * that already holds money: that has to be settled or refunded however the setting is now.
 */
export const depositActive = (b: Booking, branches: Branch[]) => !!b.deposit && (!!branches.find((x) => x.id === b.branch)?.deposit || b.deposit.collected > 0);

// A booking holds its garments from the day it is made until they come back.
export const HOLDING = ["booked", "ready_to_deliver", "delivered"];
const NOT_RENTABLE = ["inspection", "damaged", "retired", "alteration"];

/** A garment that is in stock to be rented (not removed from stock, inactive, in inspection, damaged, in alteration or retired). */
export const rentable = (g: Garment) => g.active && !NOT_RENTABLE.includes(g.status);

/**
 * Whether a garment is free for the days from..to, the way the website works it out: no other open booking holds it over
 * those days, with the "days between rentals" of Settings kept clear before and after. A garment that is out and past
 * its return day is held until today. `skip` is the booking being changed, which does not count against itself.
 */
export function garmentFree(gid: string, from: string, to: string, bookings: Booking[], buffer = 0, skip?: string): boolean {
	return !bookings.some((b) => {
		if (b.id === skip || !HOLDING.includes(b.status)) return false;
		if (!b.items.some((i) => i.gid === gid && i.status !== "removed" && !i.returnedAt)) return false;
		const end = b.status === "delivered" && b.ret < TODAY ? TODAY : b.ret;
		return from <= addDays(end, buffer) && to >= addDays(b.pickup, -buffer);
	});
}

/** Whether a garment can go on a booking for these days. */
export const canBook = (g: Garment, from: string, to: string, bookings: Booking[], buffer = 0, skip?: string) => rentable(g) && garmentFree(g.id, from, to, bookings, buffer, skip);

/** A garment's accessories on a booking, with how many of each (an accessory can be taken more than once). */
export function accGroups(g: Garment, ids: string[]) {
	const count = new Map<string, number>();
	ids.forEach((id) => count.set(id, (count.get(id) ?? 0) + 1));
	return [...count].map(([id, qty]) => ({ id, qty, name: g.acc.find((x) => x.id === id)?.name ?? "", price: accPrice(g, id) }));
}

export const accText = (g: Garment, ids: string[]) => accGroups(g, ids).map((a) => a.name + (a.qty > 1 ? " ×" + a.qty : "")).join(", ");

export const BUCKETS = ["Today", "Tomorrow", "This week", "Later", "Earlier"] as const;

export const accPrice = (g: Garment, id: string) => g.acc.find((x) => x.id === id)?.price ?? 0;

// The garment's rent (or the price agreed for it on this booking) plus its accessories.
export const baseRent = (it: BookingItem, g: Garment) => it.price ?? g.rent;
export const itemRent = (it: BookingItem, g: Garment) => baseRent(it, g) + it.acc.reduce((s, a) => s + accPrice(g, a), 0);

export type LateRules = Pick<AppSettings, "lateFeeType" | "lateFee" | "lateGraceDays" | "lateCap" | "lateSlabs">;

/**
 * The late fee for a booking that is `days` days late, by the rules in Settings: the grace days are free; then either the daily amount
 * for every late day, or the slab the late days fall in; and never more than the maximum late fee (0 = no limit).
 */
export function lateFeeFor(days: number, r: LateRules): number {
	const d = Math.max(0, days - (r.lateGraceDays || 0));
	if (d <= 0) return 0;
	let fee = d * r.lateFee;
	if (r.lateFeeType === "slab") {
		const slabs = r.lateSlabs.slice().sort((a, b) => a.from - b.from);
		const hit = slabs.find((s) => d >= s.from && (s.to === 0 || d <= s.to)) ?? slabs.filter((s) => s.from <= d).pop();
		fee = hit?.amount ?? 0;
	}
	if (r.lateCap > 0) fee = Math.min(fee, r.lateCap);
	return round2(fee);
}

export const lateRulesOf = (cfg: AppSettings): LateRules => ({ lateFeeType: cfg.lateFeeType, lateFee: cfg.lateFee, lateGraceDays: cfg.lateGraceDays, lateCap: cfg.lateCap, lateSlabs: cfg.lateSlabs });

export const lateOf = (b: Booking, cfg: AppSettings) => {
	const days = b.status === "delivered" ? Math.max(0, daysBetween(b.ret, TODAY)) : 0;
	return { days, fee: lateFeeFor(days, cfg) };
};

// Overdue once the return day has passed; the grace days only decide when a fee starts.
export const isOverdue = (b: Booking, cfg: AppSettings) => lateOf(b, cfg).days > 0;

export const effStatus = (b: Booking, cfg: AppSettings) => (isOverdue(b, cfg) ? "overdue" : b.status);

export const rentalOf = (b: Booking, garments: Garment[]) =>
	b.items.filter((i) => i.status !== "removed").reduce((s, i) => s + itemRent(i, garments.find((g) => g.id === i.gid)!), 0);

export const paidOf = (b: Booking) => (b.invoice ? b.invoice.payments.reduce((s, p) => s + p.amt, 0) : 0);

export const invTotal = (b: Booking) => (b.invoice ? b.invoice.total + (b.invoice.lateFee ?? 0) + (b.invoice.damage ?? 0) : 0);

export const balOf = (b: Booking) => (b.invoice && b.invoice.status !== "cancelled" ? Math.max(0, invTotal(b) - paidOf(b)) : 0);

/**
 * The late fee and damage of a booking, and how much of each is still unpaid, the way the server works it out: money received beyond the
 * rental part of the invoice pays the late fee first, then the damage. (The security deposit is not counted here.) The damage falls back to
 * the damage records when the invoice does not carry it.
 */
export function chargesOf(b: Booking) {
	const lateFee = b.invoice?.lateFee ?? 0;
	const damage = b.invoice?.damage || b.damages.reduce((s, d) => s + d.repair + d.replace, 0);
	const covered = Math.max(0, paidOf(b) - (b.invoice?.total ?? 0));
	return { lateFee, damage, lateUnpaid: Math.max(0, lateFee - covered), damageUnpaid: Math.max(0, damage - Math.max(0, covered - lateFee)) };
}

export const payStatus =(b: Booking) => {
	if (!b.invoice || b.invoice.status === "cancelled") return "-";
	const p = paidOf(b);
	return p >= invTotal(b) ? "paid" : p > 0 ? "partial" : "pending";
};

export const altsOf = (b: Booking) => b.items.filter((i) => i.alt && i.status !== "removed");

/** Every alteration on a garment: the first, then any further ones. */
export const itemAlts = (it: BookingItem): Alteration[] => (it.alt ? [it.alt, ...(it.more ?? [])] : []);

/** Every alteration of the booking, one entry each, with its place on the garment (0 is the first). */
export const altEntries = (b: Booking) => altsOf(b).flatMap((it) => itemAlts(it).map((alt, i) => ({ it, alt, i })));

export const pendingAlts = (b: Booking) => altEntries(b).filter((e) => e.alt.status !== "completed").length;

/** A garment's alterations as one status: done when all are, working when any has started. */
export const altGroupStatus = (list: Alteration[]): AlterationStatus => (list.every((a) => a.status === "completed") ? "completed" : list.some((a) => a.status !== "pending") ? "in_progress" : "pending");

export const altOverdue = (a: Alteration) => a.status !== "completed" && !!a.due && a.due < TODAY;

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
