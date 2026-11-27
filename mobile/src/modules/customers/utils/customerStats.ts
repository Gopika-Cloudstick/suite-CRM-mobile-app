import type { Booking } from "@/modules/bookings/types/booking.types";
import { balOf, invTotal } from "@/modules/bookings/utils/bookingMath";
import type { Customer } from "../types/customer.types";

export function custStats(c: Customer, bookings: Booking[]) {
	const all = bookings.filter((b) => b.cust === c.id);
	const live = all.filter((b) => b.status !== "cancelled");
	return {
		n: all.length,
		total: live.reduce((s, b) => s + invTotal(b), 0),
		pending: live.reduce((s, b) => s + balOf(b), 0),
		last: live.map((b) => b.booked).sort().pop()
	};
}
