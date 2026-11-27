import type { Sale } from "../types/sale.types";

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export interface SaleTotals {
	sub: number;
	discount: number;
	/** What the tax is charged on: the subtotal less the discount. */
	base: number;
	tax: number;
	total: number;
}

/**
 * A sale's amounts, the way the website works them out: the discount (a percentage of the subtotal, or a fixed
 * amount, never more than the subtotal) comes off first, then tax is charged on what is left.
 */
export function computeSale(lines: { qty: number; price: number }[], mode: "percent" | "amount", value: number, taxPct: number): SaleTotals {
	const sub = round2(lines.reduce((t, l) => t + l.qty * l.price, 0));
	const raw = mode === "percent" ? (sub * Math.min(Math.max(value, 0), 100)) / 100 : Math.max(value, 0);
	const discount = round2(Math.min(raw, sub));
	const base = round2(sub - discount);
	const tax = round2((base * taxPct) / 100);
	return { sub, discount, base, tax, total: round2(base + tax) };
}

// Sales recorded before tax and discount existed have no stored total: they are the plain sum of their lines.
export const saleSubtotal = (s: Sale) => round2(s.items.reduce((t, i) => t + i[1] * i[2], 0));
export const saleTotal = (s: Sale) => s.total ?? saleSubtotal(s);
