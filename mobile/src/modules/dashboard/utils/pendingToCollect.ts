import type { Booking } from "@/modules/bookings/types/booking.types";
import { invTotal, paidOf } from "@/modules/bookings/utils/bookingMath";
import { round2 } from "@/modules/sales/utils/saleMath";

import { hasSalesPerson, ownsBookingOf, type Person, type SalesPersonFigures } from "./salesPersonFigures";

/** One row of "Pending payments to collect", in the shape GET /dashboard/my-performance sends it. */
export interface PendingInvoice { invoice_id: number; invoice_number: string; customer_name: string; customer_phone?: string; balance_amount: number; total_amount: number; paid_amount: number }

const n = (x: unknown) => Number(x) || 0;

/**
 * "Pending payments to collect": the server's list (the one the website shows) is the base, so the table is never empty just because
 * the phone could not sync the bookings behind it (a role that may view Invoices but not Bookings, a booking list scoped to the person,
 * or a booking billed before the From date that is still unpaid).
 *
 * The synced bookings then correct it where they know better, as the figures do:
 *  - an invoice whose booking names another Sales Person is dropped (the server credits whoever was signed in);
 *  - an invoice the phone knows is cancelled, replaced or fully paid is dropped;
 *  - an unpaid invoice credited to this person that the server left out is added.
 */
export function pendingToCollect(
	server: any[] | undefined,
	local: SalesPersonFigures["pending"],
	bookings: Booking[],
	me: Person,
	branch: string,
	cust: (id: string) => { name: string; phone: string } | undefined,
	invoiceId: (no: string) => number | undefined
): PendingInvoice[] {
	const owns = ownsBookingOf(me);
	const byInvoice = new Map<string, Booking>();
	for (const b of bookings) if (b.invoice?.no) byInvoice.set(b.invoice.no, b);

	const out: PendingInvoice[] = [];
	const seen = new Set<string>();
	for (const r of Array.isArray(server) ? server : []) {
		const no = String(r?.invoice_number ?? "");
		if (!no || seen.has(no)) continue;
		const b = byInvoice.get(no);
		let row: PendingInvoice = {
			invoice_id: n(r.invoice_id ?? r.id) || (invoiceId(no) ?? 0),
			invoice_number: no,
			customer_name: String(r.customer_name ?? ""),
			customer_phone: r.customer_phone ?? undefined,
			balance_amount: n(r.balance_amount ?? r.balance),
			total_amount: n(r.total_amount),
			paid_amount: n(r.paid_amount)
		};
		if (b) {
			// Only a booking that names another Sales Person moves the invoice to them. One with no Sales Person stays as the server
			// credits it, even when the phone cannot tell who handled it.
			if ((hasSalesPerson(b) && !owns(b)) || (branch && b.branch !== branch)) continue;
			if (b.invoice!.status === "cancelled" || b.invoice!.status === "changed") continue;
			const total = invTotal(b), paid = paidOf(b);
			const sBal = r.balance_amount ?? r.balance;
			// The lower balance wins: a payment taken on the phone since the server answered lowers it, and an invoice whose payments
			// the phone could not read (paid shows 0) never comes back at its full amount.
			const balance = round2(sBal == null ? Math.max(0, total - paid) : Math.min(n(sBal), Math.max(0, total - paid)));
			row = { ...row, total_amount: round2(total), paid_amount: round2(Math.max(paid, row.paid_amount)), balance_amount: balance, customer_name: row.customer_name || (cust(b.cust)?.name ?? ""), customer_phone: row.customer_phone ?? cust(b.cust)?.phone };
		}
		if (row.balance_amount <= 0) continue;
		seen.add(no);
		out.push(row);
	}
	local.forEach((p, i) => {
		if (seen.has(p.no)) return;
		seen.add(p.no);
		out.push({ invoice_id: invoiceId(p.no) ?? -(i + 1), invoice_number: p.no, customer_name: cust(p.cust)?.name ?? "", customer_phone: cust(p.cust)?.phone, balance_amount: p.balance, total_amount: p.total, paid_amount: p.paid });
	});
	return out.sort((a, b) => b.balance_amount - a.balance_amount);
}
