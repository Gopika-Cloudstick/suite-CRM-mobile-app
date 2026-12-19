import { cleanName } from "@/common/utils/format";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { invTotal, paidOf } from "@/modules/bookings/utils/bookingMath";
import type { Sale } from "@/modules/sales/types/sale.types";
import { round2, saleTotal } from "@/modules/sales/utils/saleMath";

/** The signed-in person, as the staff list knows them. */
export interface Person { id: string; name: string }

export interface SalesPersonFigures {
	total_sales: number; sales_count: number;
	total_billing: number; invoices_count: number;
	amount_collected: number;
	pending_amount: number; pending_invoices: number;
	/** The unpaid invoices behind pending_amount, biggest balance first. */
	pending: { no: string; cust: string; total: number; paid: number; balance: number }[];
}

/** Whether a record's Sales Person is `me`: the id decides when the record has one; the name is the fallback for records the server sent without it. */
function isMeOf(me: Person) {
	const norm = (n: string) => cleanName(n).toLowerCase();
	return (id: string | undefined, name: string) => (id ? id === me.id : !!norm(name) && norm(name) === norm(me.name));
}

export const hasSalesPerson = (b: Booking) => !!(b.staffId || cleanName(b.staff ?? ""));

/**
 * Who handled a booking that has no Sales Person: the handler the server named, else whoever raised its invoice, else whoever
 * created it (its oldest "created" history line), else whoever took its first payment. The server does not always name the
 * handler, and without these fallbacks such a booking was credited to no one, so its billing and payments counted as 0.
 */
function handlerOf(b: Booking) {
	const created = [...(b.history ?? [])].reverse().find((h) => /created/i.test(h[0]) && cleanName(h[2] ?? ""));
	const firstPay = b.invoice?.payments.find((p) => cleanName(p.by ?? ""));
	return [b.handledBy, b.invoice?.by, created?.[2], firstPay?.by].map((x) => cleanName(x ?? "")).find(Boolean) ?? "";
}

/** Whether a booking (and so its invoice) is credited to `me`: its Sales Person, or whoever handled it when it has none. */
export function ownsBookingOf(me: Person) {
	const isMe = isMeOf(me);
	return (b: Booking) => (hasSalesPerson(b) ? isMe(b.staffId, b.staff) : isMe(undefined, handlerOf(b)));
}

/** Whether a payment on a booking is credited to `me`: the booking's Sales Person when it has one, else whoever took the payment. */
function myPaymentOf(me: Person) {
	const isMe = isMeOf(me);
	const owns = ownsBookingOf(me);
	return (b: Booking, p: { by?: string }) => (hasSalesPerson(b) ? owns(b) : isMe(undefined, cleanName(p.by ?? "") || handlerOf(b)));
}

/**
 * Sales, billing and collections credited to the Sales Person of each sale or booking, not to whoever was signed in when it was
 * created or when the money was taken. So when a branch manager makes a sale for Vignesh, or takes the payment on Vignesh's sale,
 * the sale and the money both count for Vignesh.
 *
 * A record with no Sales Person (a bulk booking, an old sale) stays with whoever handled it (see handlerOf), and each payment on
 * such a booking counts for whoever took it.
 * The definitions are the website's "My performance" ones, with only the person changed:
 *  - Total sales: completed product sales dated in the range.
 *  - Total billing: invoices billed in the range; cancelled and replaced invoices are left out.
 *  - Collected: payments taken in the range on those sales and invoices, less what was paid back in the range. Security deposits are not counted.
 *  - Pending amount: unpaid balance of the active invoices billed in the range.
 *
 * `branch` is a branch id to count only that branch, or "" for every branch.
 */
export function salesPersonFigures(me: Person, bookings: Booking[], sales: Sale[], from: string, to: string, branch: string): SalesPersonFigures {
	const inRange = (d?: string) => !!d && (!from || d >= from) && (!to || d <= to);
	const inBranch = (b: string) => !branch || b === branch;
	const isMe = isMeOf(me);
	const ownsBooking = ownsBookingOf(me);
	const myPayment = myPaymentOf(me);
	const sum = (xs: number[]) => round2(xs.reduce((t, x) => t + (Number(x) || 0), 0));

	const mySales = sales.filter((s) => inBranch(s.branch) && isMe(s.staffId, s.staff));
	const completed = mySales.filter((s) => s.status === "completed" && inRange(s.date));
	// A payment the server kept no day for was taken on the day of the sale.
	const saleIn = mySales.flatMap((s) => (s.payments ?? []).filter((p) => inRange(p.at || s.date)).map((p) => p.amt));
	const saleOut = mySales.flatMap((s) => (s.refunds ?? []).filter((p) => inRange(p.at || s.cancelledAt || s.date)).map((p) => p.amt));

	const invoiced = bookings.filter((b) => b.invoice && inBranch(b.branch));
	const myBookings = invoiced.filter(ownsBooking);
	// An invoice the server kept no billing day for was billed on the day the booking was made.
	const billed = myBookings.filter((b) => b.invoice!.status !== "cancelled" && b.invoice!.status !== "changed" && inRange(b.invoice!.date || b.booked));
	// Payments are credited one by one, so on a booking with no Sales Person each person gets the money they took themselves.
	const invIn = invoiced.flatMap((b) => b.invoice!.payments.filter((p) => inRange(p.date || p.at?.slice(0, 10)) && myPayment(b, p)).map((p) => p.amt));
	const invOut = invoiced.flatMap((b) => (b.invoice!.refunds ?? []).filter((p) => inRange(p.date || p.at?.slice(0, 10)) && myPayment(b, p)).map((p) => p.amt));

	const pending = billed
		.filter((b) => b.invoice!.status === "active")
		.map((b) => ({ no: b.invoice!.no, cust: b.cust, total: round2(invTotal(b)), paid: round2(paidOf(b)), balance: round2(Math.max(0, invTotal(b) - paidOf(b))) }))
		.filter((p) => p.balance > 0)
		.sort((a, b) => b.balance - a.balance);

	return {
		total_sales: sum(completed.map(saleTotal)),
		sales_count: completed.length,
		total_billing: sum(billed.map(invTotal)),
		invoices_count: billed.length,
		amount_collected: round2(sum([...saleIn, ...invIn]) - sum([...saleOut, ...invOut])),
		pending_amount: sum(pending.map((p) => p.balance)),
		pending_invoices: pending.length,
		pending
	};
}
