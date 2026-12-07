import { round2 } from "@/common/utils/discount";
import type { Booking, Payment } from "@/modules/bookings/types/booking.types";
import { accGroups, activeItems, baseRent, invTotal } from "@/modules/bookings/utils/bookingMath";
import type { Garment } from "@/modules/inventory/types/inventory.types";
import type { DiscountRequest } from "../types/discount.types";

export interface InvoiceLine {
	key: string;
	description: string;
	/** Category, size, colour and brand of a garment line. */
	detail: string;
	qty: number;
	rate: number;
	amount: number;
	/** The garment's photo and colour (garment lines only), so the bill shows what was rented. */
	image?: string;
	hex?: string;
}

/** The bill's lines: each garment at its rent, then each accessory taken with it ("Sash for Sherwani"). */
export function invoiceLines(b: Booking, garments: Garment[]): InvoiceLine[] {
	return activeItems(b).flatMap((it) => {
		const g = garments.find((x) => x.id === it.gid);
		if (!g) return [];
		const rent = baseRent(it, g);
		const lines: InvoiceLine[] = [{ key: it.gid, description: `${g.name} (${g.bc})`, detail: [g.cat, g.size, g.color, g.brand].filter(Boolean).join(" / "), qty: 1, rate: rent, amount: rent, image: g.shown, hex: g.hex }];
		accGroups(g, it.acc).forEach((a) => lines.push({ key: it.gid + a.id, description: `${a.name} for ${g.name}`, detail: "", qty: a.qty, rate: a.price, amount: round2(a.price * a.qty) }));
		return lines;
	});
}

/** The tax is split in half between CGST and SGST (the odd paisa goes to SGST), as on the website's invoice. */
export function taxSplit(tax: number) {
	const cgst = Math.round(tax * 50) / 100;
	return { cgst, sgst: round2(tax - cgst) };
}

/** Advance or later payment: the kind recorded on the payment, else the first payment is the advance. */
export const payKind = (b: Booking, i: number): "advance" | "payment" => b.invoice?.payments[i]?.type ?? (i === 0 ? "advance" : "payment");

export const advancePaid = (b: Booking) => (b.invoice ? b.invoice.payments.reduce((s, p, i) => s + (payKind(b, i) === "advance" ? p.amt : 0), 0) : 0);

/** Whether the advance already covered the whole bill. */
export const paidInFull = (b: Booking) => !!b.invoice && invTotal(b) > 0 && advancePaid(b) + 0.005 >= invTotal(b);

export const lastPayment = (b: Booking): Payment | undefined => b.invoice?.payments.reduce<Payment | undefined>((last, p) => (!last || p.date >= last.date ? p : last), undefined);

/** Discounts asked for on this invoice that a manager has not approved yet. */
export const pendingDiscount = (b: Booking, requests: DiscountRequest[]) => (b.invoice ? requests.filter((r) => r.invoice === b.invoice!.no && r.status === "pending").reduce((s, r) => s + r.amount, 0) : 0);

export const lateAndDamage = (b: Booking) => ({ late: b.invoice?.lateFee ?? 0, damage: b.invoice?.damage ?? 0 });

export const payLabel = (b: Booking, i: number) => (payKind(b, i) === "advance" ? (paidInFull(b) ? "Full payment" : "Advance") : "Payment");
