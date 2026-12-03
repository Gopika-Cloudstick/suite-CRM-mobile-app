import { PAY_MODES } from "@/common/config/appConfig";
import { round2 } from "@/common/utils/discount";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { balOf, invTotal, paidOf } from "@/modules/bookings/utils/bookingMath";
import type { Branch } from "@/modules/branches/types/branch.types";
import type { Sale } from "@/modules/sales/types/sale.types";

export interface Period {
	from: string;
	to: string;
	/** "" = every branch in view. */
	branch: string;
}

interface Flow {
	day: string;
	branch: string;
	/** Payment mode, as a key of PAY_MODES. */
	mode: string;
	amount: number;
	kind: "in" | "out";
	/** Taken when the booking was made (the advance), not later. */
	advance?: boolean;
}

export interface ModeRow { mode: string; received: number; refunded: number; net: number }
export interface BranchRow { id: string; name: string; invoices: number; billing: number; received: number; refunded: number; advance: number; outstanding: number }
export interface DayRow { day: string; invoices: number; billing: number; received: number; refunded: number; outstanding: number }

export interface AccountSummary {
	received: number;
	refunded: number;
	net: number;
	billing: number;
	invoices: number;
	advance: number;
	outstanding: number;
	byMode: ModeRow[];
	byBranch: BranchRow[];
	days: DayRow[];
	/** Billing less what was paid on those invoices should equal what is outstanding. */
	recon: { billing: number; paid: number; outstanding: number; difference: number; invoices: string[] };
}

const modeKey = (m: string) => PAY_MODES.find(([k, l]) => k === m || l.toLowerCase() === m.toLowerCase())?.[0] ?? m;
const dayOf = (stamp: string) => stamp.slice(0, 10);
// A cancelled invoice and one replaced by an edited one are not billing.
const counts = (b: Booking) => !!b.invoice && b.invoice.status !== "cancelled" && b.invoice.status !== "changed";

/** Every movement of money in the bookings and sales: payments received, deposits taken, and refunds given back. */
function flowsOf(bookings: Booking[], sales: Sale[]): Flow[] {
	const out: Flow[] = [];
	for (const b of bookings) {
		const inv = b.invoice;
		inv?.payments.forEach((p) => out.push({ day: p.date, branch: b.branch, mode: modeKey(p.mode), amount: p.amt, kind: "in", advance: p.date === inv.date }));
		const d = b.deposit;
		if (d && d.collected > 0) {
			const handed = b.items.map((i) => i.deliveredAt).filter(Boolean).sort()[0] ?? b.booked;
			const mode = modeKey(d.collectedVia?.mode ?? "cash");
			out.push({ day: handed, branch: b.branch, mode, amount: d.collected, kind: "in" });
			if (d.status === "settled" && d.refund && d.refund.amount > 0) out.push({ day: dayOf(d.refund.at), branch: b.branch, mode: modeKey(d.refund.mode), amount: d.refund.amount, kind: "out" });
			if (d.status === "refunded") {
				const at = b.history.find((h) => /^Security deposit of .* refunded/.test(h[0]));
				out.push({ day: at ? dayOf(at[1]) : b.booked, branch: b.branch, mode, amount: d.collected, kind: "out" });
			}
		}
	}
	for (const s of sales) {
		// Each payment counts on the day it was taken (older sales kept no day: the day of the sale).
		s.payments?.forEach((p) => out.push({ day: p.at ? dayOf(p.at) : s.date, branch: s.branch, mode: modeKey(p.mode), amount: p.amt, kind: "in" }));
		if (s.status !== "cancelled") continue;
		// A cancelled sale gives back what was paid, on the day it was paid back (the cancel day), not the day it was sold.
		const back = s.refunds?.length ? s.refunds : s.payments ?? [];
		back.forEach((p) => out.push({ day: (s.refunds?.length && p.at ? dayOf(p.at) : s.cancelledAt ? dayOf(s.cancelledAt) : s.date), branch: s.branch, mode: modeKey(p.mode), amount: p.amt, kind: "out" }));
	}
	return out;
}

/**
 * The account summary for a period, the way the website works it out: received and refunded count everything (invoices, sales,
 * deposits); billing, the invoice count, advance and outstanding count only the invoices dated in the period, leaving out
 * cancelled and replaced ones.
 */
export function accountSummary(bookings: Booking[], sales: Sale[], branches: Branch[], p: Period): AccountSummary {
	const inPeriod = (day: string) => day >= p.from && day <= p.to;
	const inBranch = (id: string) => !p.branch || id === p.branch;
	const flows = flowsOf(bookings, sales).filter((f) => inPeriod(f.day) && inBranch(f.branch));
	const billed = bookings.filter((b) => counts(b) && inPeriod(b.invoice!.date) && inBranch(b.branch));

	const sum = (xs: number[]) => round2(xs.reduce((s, v) => s + v, 0));
	const received = sum(flows.filter((f) => f.kind === "in").map((f) => f.amount));
	const refunded = sum(flows.filter((f) => f.kind === "out").map((f) => f.amount));
	const billing = sum(billed.map(invTotal));
	const outstanding = sum(billed.map(balOf));
	const paid = sum(billed.map(paidOf));

	const modes = [...new Set(flows.map((f) => f.mode))];
	const byMode: ModeRow[] = modes.map((m) => {
		const r = sum(flows.filter((f) => f.mode === m && f.kind === "in").map((f) => f.amount));
		const o = sum(flows.filter((f) => f.mode === m && f.kind === "out").map((f) => f.amount));
		return { mode: m, received: r, refunded: o, net: round2(r - o) };
	}).sort((a, b) => b.net - a.net);

	const byBranch: BranchRow[] = branches.filter((b) => inBranch(b.id)).map((br) => {
		const mine = billed.filter((b) => b.branch === br.id);
		const f = flows.filter((x) => x.branch === br.id);
		return {
			id: br.id,
			name: br.name,
			invoices: mine.length,
			billing: sum(mine.map(invTotal)),
			received: sum(f.filter((x) => x.kind === "in").map((x) => x.amount)),
			refunded: sum(f.filter((x) => x.kind === "out").map((x) => x.amount)),
			advance: sum(f.filter((x) => x.kind === "in" && x.advance).map((x) => x.amount)),
			outstanding: sum(mine.map(balOf))
		};
	}).filter((r) => r.invoices || r.received || r.refunded);

	const days = new Map<string, DayRow>();
	const day = (d: string) => { let r = days.get(d); if (!r) { r = { day: d, invoices: 0, billing: 0, received: 0, refunded: 0, outstanding: 0 }; days.set(d, r); } return r; };
	billed.forEach((b) => { const r = day(b.invoice!.date); r.invoices += 1; r.billing = round2(r.billing + invTotal(b)); r.outstanding = round2(r.outstanding + balOf(b)); });
	flows.forEach((f) => { const r = day(f.day); if (f.kind === "in") r.received = round2(r.received + f.amount); else r.refunded = round2(r.refunded + f.amount); });

	const difference = round2(billing - paid - outstanding);
	const off = Math.abs(difference) >= 0.01 ? billed.filter((b) => Math.abs(invTotal(b) - paidOf(b) - balOf(b)) >= 0.01).map((b) => b.invoice!.no) : [];

	return {
		received,
		refunded,
		net: round2(received - refunded),
		billing,
		invoices: billed.length,
		advance: sum(flows.filter((f) => f.kind === "in" && f.advance).map((f) => f.amount)),
		outstanding,
		byMode,
		byBranch,
		days: [...days.values()].sort((a, b) => (a.day < b.day ? 1 : -1)),
		recon: { billing, paid, outstanding, difference, invoices: off }
	};
}
