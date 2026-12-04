import { useEffect, useState } from "react";

import { api } from "@/common/api/client";

export interface MyFigures {
	total_sales: number; sales_count: number;
	bookings_handled: number; booking_value: number; bookings_completed: number; bookings_open: number;
	total_billing: number; invoices_count: number; amount_collected: number; pending_amount: number; pending_invoices: number;
	discounts_given: number; discounts_count: number;
	alterations_completed: number; alterations_assigned: number;
}
export interface PendingInvoice { invoice_id: number; invoice_number: string; customer_name: string; customer_phone?: string; balance_amount: number; total_amount: number; paid_amount: number }
export interface MyPerformance { role_name?: string; figures: MyFigures; pending_invoices: PendingInvoice[] }

// The website"s "My performance" figures (GET /users/:id/dashboard/my-performance): only what the signed-in person did in the range.
// Results are tied to the range they were fetched for, so a stale range is shown as loading, never as the new range"s numbers.
export function useMyPerformance(from: string, to: string, enabled: boolean) {
	const key = from + "|" + to;
	const [got, setGot] = useState<{ key: string; data: MyPerformance | null; error: string } | null>(null);
	useEffect(() => {
		if (!enabled) return;
		let live = true;
		api.get("/dashboard/my-performance", { from, to })
			.then((r) => { if (!live) return; const d = r?.data ?? r?.message; setGot(d?.figures ? { key, data: d, error: "" } : { key, data: null, error: "No figures came back" }); })
			.catch((e) => { if (live) setGot({ key, data: null, error: e?.message || "Could not load your figures" }); });
		return () => { live = false; };
	}, [key, from, to, enabled]);
	const cur = got?.key === key ? got : null;
	return { data: cur?.data ?? null, error: cur?.error ?? "", loading: enabled && !cur };
}
