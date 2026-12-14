import type { Booking } from "@/modules/bookings/types/booking.types";
import { invTotal, paidOf } from "@/modules/bookings/utils/bookingMath";
import { round2 } from "@/modules/sales/utils/saleMath";

import type { DashboardTotals } from "../hooks/useDashboardStats";

/**
 * The website dashboard's billing figures worked out from the bookings on the phone, used only when the server's own
 * figures cannot be had. Same definitions as the website:
 *  - Total billing: invoices dated in the range; cancelled and replaced ("changed") invoices are left out.
 *  - Payment collected: the paid part of those same invoices (never more than an invoice's total).
 *  - Outstanding balance: the unpaid balance of the active ones among them.
 * Product sales are not billing (they are Total sales), and security deposits are not payments.
 */
export function billingTotals(bookings: Booking[], from: string, to: string): Omit<DashboardTotals, "totalSales"> {
	const billed = bookings.filter((b) => b.invoice && b.invoice.status !== "cancelled" && b.invoice.status !== "changed" && b.invoice.date >= from && b.invoice.date <= to);
	let totalBilling = 0, paymentCollected = 0, outstandingBalance = 0;
	for (const b of billed) {
		const total = invTotal(b);
		const paid = Math.min(paidOf(b), total);
		totalBilling += total;
		paymentCollected += paid;
		if (b.invoice!.status === "active") outstandingBalance += Math.max(0, total - paid);
	}
	return { totalBilling: round2(totalBilling), paymentCollected: round2(paymentCollected), outstandingBalance: round2(outstandingBalance) };
}
