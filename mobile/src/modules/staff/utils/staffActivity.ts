import type { Booking } from "@/modules/bookings/types/booking.types";
import { altEntries, invTotal } from "@/modules/bookings/utils/bookingMath";
import type { DiscountRequest } from "@/modules/invoices/types/discount.types";

/** What one person did between two days (an empty day means no limit), the way the website's staff page counts it. */
export function staffActivity(name: string, bookings: Booking[], requests: DiscountRequest[], from: string, to: string) {
	const inRange = (d: string) => (!from || d >= from) && (!to || d <= to);
	// A booking counts for the sales person it was made for, and for whoever handled it at the counter.
	const mine = bookings.filter((b) => (b.staff === name || b.handledBy === name) && inRange(b.booked));
	const rows = mine.map((b) => ({ b, role: b.staff === name ? "Sales person" : "Handled by" }));
	const assigned = mine.filter((b) => b.staff === name);
	const handled = mine.filter((b) => b.handledBy === name);

	const invoices = bookings.filter((b) => b.staff === name && b.invoice && inRange(b.invoice.date));
	const bills = invoices.map((b) => ({ b, inv: b.invoice! }));

	// A discount request is made by one person; only the approved ones were given.
	const discounts = requests.filter((d) => d.by === name);
	const given = discounts.filter((d) => d.status === "approved");

	// Alterations are given to a tailor, by the day they are expected.
	const alts = bookings.flatMap((b) => altEntries(b).filter((e) => e.alt.tailor === name && inRange(e.alt.due)).map((e) => ({ b, ...e })));

	return {
		rows,
		bills,
		discounts,
		alts,
		summary: {
			handled: handled.length,
			assigned: assigned.length,
			bulk: mine.filter((b) => b.bulk).length,
			bills: bills.length,
			billsValue: bills.reduce((t, x) => t + invTotal(x.b), 0),
			discountsCount: given.length,
			discountsGiven: given.reduce((t, d) => t + d.amount, 0),
			altsDone: alts.filter((a) => a.alt.status === "completed").length,
			altsAssigned: alts.length,
			altsOpen: alts.filter((a) => a.alt.status !== "completed").length
		}
	};
}
