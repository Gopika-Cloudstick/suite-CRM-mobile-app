import type { Booking } from "@/modules/bookings/types/booking.types";
import { balOf, invTotal, paidOf } from "@/modules/bookings/utils/bookingMath";
import type { Sale } from "@/modules/sales/types/sale.types";
import { saleTotal } from "@/modules/sales/utils/saleMath";
import { TODAY } from "@/common/config/appConfig";
import type { Customer } from "../types/customer.types";

export function custStats(c: Customer, bookings: Booking[]) {
	const all = bookings.filter((b) => b.cust === c.id);
	const live = all.filter((b) => b.status !== "cancelled");
	return {
		n: all.length,
		live: live.length,
		total: live.reduce((s, b) => s + invTotal(b), 0),
		billed: live.reduce((s, b) => s + (b.invoice && b.invoice.status !== "cancelled" ? invTotal(b) : 0), 0),
		collected: live.reduce((s, b) => s + paidOf(b), 0),
		pending: live.reduce((s, b) => s + balOf(b), 0),
		last: live.map((b) => b.booked).sort().pop(),
		active: live.some((b) => ["booked", "ready_to_deliver", "delivered"].includes(b.status))
	};
}

/** A sale is made to a customer by name ("-" is a sale with no customer). */
export function saleStats(c: Customer, sales: Sale[]) {
	const mine = sales.filter((s) => s.cust === c.name && s.status !== "cancelled");
	return {
		n: mine.length,
		amount: mine.reduce((t, s) => t + saleTotal(s), 0),
		last: mine.map((s) => s.date).sort().pop()
	};
}

export const registeredThisMonth = (c: Customer) => c.since.slice(0, 7) === TODAY.slice(0, 7);
