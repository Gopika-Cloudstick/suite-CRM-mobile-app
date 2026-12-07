import type { Booking, BookingItem } from "@/modules/bookings/types/booking.types";
import { activeItems, accGroups, chargesOf, lateFeeFor, lateRulesOf } from "@/modules/bookings/utils/bookingMath";
import type { Garment } from "@/modules/inventory/types/inventory.types";
import type { AppSettings } from "@/modules/settings/types/settings.types";
import { daysBetween } from "@/common/utils/format";

export type DepositState = "none" | "held" | "settled";

export interface Settlement {
	collected: number;
	lateDays: number;
	lateFee: number;
	damage: number;
	/** What the deposit covers: the late fee first, then the damage. */
	deductions: number;
	refundable: number;
	/** What the deposit could not cover; it stays due on the invoice. */
	extraDue: number;
	status: DepositState;
}

/** Total repair and replacement cost recorded against a booking. */
export const damageTotal = (b: Booking) => b.damages.reduce((s, d) => s + d.repair + d.replace, 0);

export function depositState(b: Booking): DepositState {
	const d = b.deposit;
	if (!d) return "none";
	if (d.status === "settled" || d.status === "refunded") return "settled";
	return d.collected > 0 ? "held" : "none";
}

/**
 * The deposit settlement of a booking. Once it is returned the figures are the ones the return worked out; while
 * garments are still out, they are previewed for the chosen return date and the damage recorded so far.
 */
export function settlementOf(b: Booking, cfg: AppSettings, returnDate?: string): Settlement {
	const d = b.deposit;
	const collected = d?.collected ?? 0;
	let lateDays: number;
	let lateFee: number;
	let damage: number;
	// What the deposit may still cover: the late fee and damage that are unpaid (what was paid at the return is not taken again).
	let owed: number;
	if (b.status === "returned" || b.status === "cancelled") {
		const c = chargesOf(b);
		lateDays = b.invoice?.lateDays ?? 0;
		lateFee = b.invoice ? c.lateFee : (d?.late ?? 0);
		damage = c.damage;
		owed = b.invoice ? c.lateUnpaid + c.damageUnpaid : lateFee + damage;
	} else {
		lateDays = Math.max(0, daysBetween(b.ret, returnDate ?? b.ret));
		lateFee = lateFeeFor(lateDays, lateRulesOf(cfg));
		damage = damageTotal(b);
		owed = lateFee + damage;
	}
	const state = depositState(b);
	const deductions = state === "settled" ? (d?.late ?? 0) + (d?.damage ?? 0) : Math.min(collected, owed);
	return {
		collected,
		lateDays,
		lateFee,
		damage,
		deductions,
		refundable: Math.max(0, collected - deductions),
		extraDue: Math.max(0, owed - collected),
		status: state
	};
}

export interface AccLine {
	id: string;
	name: string;
	qty: number;
	missing: number;
}

/** The accessories a garment went out with, and how many of each came back missing. */
export function accLines(g: Garment, it: BookingItem, b: Booking): AccLine[] {
	const lost = b.damages.filter((d) => d.gid === it.gid).flatMap((d) => d.missingIds ?? []);
	return accGroups(g, it.acc).map((a) => ({ id: a.id, name: a.name, qty: a.qty, missing: lost.filter((x) => x === a.id).length }));
}

export const accLabel = (a: AccLine) => a.name + (a.qty > 1 ? " ×" + a.qty : "") + (a.missing ? (a.qty > 1 ? ` (${a.missing} missing)` : " (missing)") : "");

export const liveCount = (b: Booking) => activeItems(b).length;
export const deliveredCount = (b: Booking) => activeItems(b).filter((i) => i.deliveredAt).length;
export const returnedCount = (b: Booking) => activeItems(b).filter((i) => i.returnedAt).length;

/** The wa.me link for the late-return reminder (the same message the website sends). */
export function overdueReminderLink(name: string, phone: string, id: string, due: string, fee: number, country: string): string {
	const digits = phone.replace(/\D/g, "");
	const to = digits.length === 10 ? country.replace(/\D/g, "") + digits : digits;
	const msg = `Hello ${name}, your rental ${id} was due on ${due}. Please return the garments at the earliest. Late fee so far: ₹${fee}.`;
	return `https://wa.me/${to}?text=${encodeURIComponent(msg)}`;
}
