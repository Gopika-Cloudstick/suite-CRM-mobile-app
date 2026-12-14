import { useEffect, useMemo, useState } from "react";

import { api } from "@/common/api/client";
import { invoiceIds } from "@/common/api/mappers";
import { useScope } from "@/common/hooks/useLookups";
import { useAppSelector } from "@/store/hooks";

export interface MyFigures {
	total_sales: number; sales_count: number;
	bookings_handled: number; booking_value: number; bookings_completed: number; bookings_open: number;
	total_billing: number; invoices_count: number; amount_collected: number; pending_amount: number; pending_invoices: number;
	discounts_given: number; discounts_count: number;
	alterations_completed: number; alterations_assigned: number;
}
/** One row of "Pending payments to collect". */
export interface PendingInvoice { invoice_id: number; invoice_number: string; customer_name: string; customer_phone?: string; balance_amount: number; total_amount: number; paid_amount: number }
export interface MyPerformance { role_name?: string; figures: MyFigures; pending_invoices: PendingInvoice[] }

const n = (x: unknown) => Number(x) || 0;
const FIGURE_KEYS: (keyof MyFigures)[] = [
	"total_sales", "sales_count", "bookings_handled", "booking_value", "bookings_completed", "bookings_open",
	"total_billing", "invoices_count", "amount_collected", "pending_amount", "pending_invoices",
	"discounts_given", "discounts_count", "alterations_completed", "alterations_assigned"
];

/** The server's answer, with every figure a number (the server may send amounts as strings) and every pending row complete. */
function normalise(d: any): MyPerformance {
	const figures = Object.fromEntries(FIGURE_KEYS.map((k) => [k, n(d?.figures?.[k])])) as unknown as MyFigures;
	const pending_invoices: PendingInvoice[] = (Array.isArray(d?.pending_invoices) ? d.pending_invoices : [])
		.map((r: any) => {
			const no = String(r?.invoice_number ?? "");
			return {
				invoice_id: n(r?.invoice_id ?? r?.id) || (invoiceIds.get(no) ?? 0),
				invoice_number: no,
				customer_name: String(r?.customer_name ?? ""),
				customer_phone: r?.customer_phone ?? undefined,
				balance_amount: n(r?.balance_amount ?? r?.balance),
				total_amount: n(r?.total_amount),
				paid_amount: n(r?.paid_amount)
			};
		})
		.filter((r: PendingInvoice) => r.invoice_number && r.balance_amount > 0);
	return { role_name: d?.role_name, figures, pending_invoices };
}

// "My performance" (GET /users/:id/dashboard/my-performance): only what the signed-in person did in the From / To range.
//
// Every figure and the pending list are shown exactly as the server works them out, the same answer the website's
// "My performance" shows, so the app and the website always agree. Nothing is recounted on the phone: the phone only
// holds the bookings, invoices and payments the role may see, so a recount there gave different (wrong) totals.
//
// The figures belong to the branch being worked in (the login's own branch, or the one picked in the branch switcher), sent as
// branch_id exactly as the website does (its request layer adds the chosen branch to every GET); without branch_id the server
// adds up the person's figures across every branch.
// Results are tied to the range and branch they were fetched for, so a stale one is shown as loading, never as the new one's numbers.
export function useMyPerformance(from: string, to: string, enabled: boolean) {
	const { branchId } = useScope();
	const branch = /^\d+$/.test(branchId) ? branchId : "";
	const key = from + "|" + to + "|" + branch;
	const [got, setGot] = useState<{ key: string; data: MyPerformance | null; error: string } | null>(null);
	// Each sync replaces these lists, so the figures are read again after a sale, booking or payment is saved (or a pull to refresh),
	// keeping the last figures on screen meanwhile.
	const bookings = useAppSelector((s) => s.bookings.bookings);
	const sales = useAppSelector((s) => s.sales.sales);
	useEffect(() => {
		if (!enabled) return;
		let live = true;
		// A failed re-read (say the network dropped) keeps the figures already shown for this range; only a first read shows the error.
		const fail = (error: string) => setGot((prev) => (prev?.key === key && prev.data ? prev : { key, data: null, error }));
		api.get("/dashboard/my-performance", { from, to, branch_id: branch || undefined })
			.then((r) => { if (!live) return; const d = r?.data ?? r?.message; if (d?.figures) setGot({ key, data: normalise(d), error: "" }); else fail("No figures came back"); })
			.catch((e) => { if (live) fail(e?.message || "Could not load your figures"); });
		return () => { live = false; };
	}, [key, from, to, branch, enabled, bookings, sales]);
	const cur = got?.key === key ? got : null;
	const data = useMemo(() => cur?.data ?? null, [cur]);
	return { data, error: cur?.error ?? "", loading: enabled && !cur };
}
