import { useEffect, useState } from "react";

import { api } from "@/common/api/client";
import { useScope } from "@/common/hooks/useLookups";

/** The website dashboard's top figures (GET /users/:id/dashboard → totals), for the range and branch asked for. */
export interface DashboardTotals {
	/** Completed product sales dated in the range. */
	totalSales: number;
	/** Invoices dated in the range; cancelled and replaced invoices are left out. */
	totalBilling: number;
	/** The paid part of the invoices in totalBilling (totalBilling = paymentCollected + outstandingBalance). */
	paymentCollected: number;
	/** Unpaid balance of the active invoices dated in the range. */
	outstandingBalance: number;
}

export interface DashboardStats {
	/** The top figures, or null when the server sent none. */
	totals: DashboardTotals | null;
	/** Payment collection by mode: [mode as the server names it, amount]. */
	payments: [string, number][];
	/** Stock by status: [status as the server names it, garment count]. */
	stock: [string, number][];
	/** The website's "High-use products" and "Low-use products" lists, or null when the server sent none. */
	usage: { high: UsageRow[]; low: UsageRow[] } | null;
}

/** One garment in the high-use / low-use lists, as the website shows it. */
export interface UsageRow { key: string; name: string; branch: string; rentals: number }

const num = (x: unknown) => Number(x) || 0;
const usageRows = (list: unknown, side: string): UsageRow[] =>
	(Array.isArray(list) ? list : []).map((g: any, i: number) => ({
		key: side + "-" + String(g?.id ?? g?.garment_id ?? g?.barcode ?? i) + "-" + i,
		name: String(g?.name ?? ""),
		branch: String(g?.branch_name ?? ""),
		rentals: num(g?.rental_count)
	}));

// The website's Dashboard gets its figures from the server (GET /users/:id/dashboard), worked out once for everyone.
// Asking for the same numbers here, for the same date range and branch, is what keeps the two apps showing identical figures.
// null while loading or when the server cannot be reached (the screen then falls back to its own sums).
// Anything passed after the range (the bookings and sales lists) triggers a refetch when it changes.
export function useDashboardStats(from: string, to: string, ...changes: unknown[]): DashboardStats | null {
	return useStats(undefined, from, to, changes);
}

// The same figures for one branch picked on a card (the Money in branch filter). Asks nothing and returns null while no
// branch is picked, so the page-wide call above stays the only one in that case.
export function useBranchDashboardStats(branch: string, from: string, to: string, ...changes: unknown[]): DashboardStats | null {
	return useStats(branch || null, from, to, changes);
}

// branch: undefined = the branch(es) being worked in, null = skip, a branch id = that branch only.
function useStats(branch: string | null | undefined, from: string, to: string, changes: unknown[]): DashboardStats | null {
	const { branchId: scopeBranch, isBound } = useScope();
	const skip = branch === null;
	// A person tied to one branch always gets that branch (the server works it out), whatever was picked.
	const branchId = isBound ? "" : branch ?? scopeBranch;
	const key = from + "|" + to + "|" + branchId;
	const [got, setGot] = useState<{ key: string; stats: DashboardStats } | null>(null);

	useEffect(() => {
		if (skip) return;
		let live = true;
		api.get("/dashboard", { from, to, branch_id: branchId || undefined })
			.then((r) => {
				const d = r?.data ?? r?.message ?? {};
				if (!live || !Array.isArray(d.payment_by_mode) || !Array.isArray(d.stock_by_status)) return;
				const t = d.totals;
				setGot({
					key,
					stats: {
						totals: t && typeof t === "object"
							? { totalSales: num(t.total_sales), totalBilling: num(t.total_billing), paymentCollected: num(t.payment_collected), outstandingBalance: num(t.outstanding_balance) }
							: null,
						payments: d.payment_by_mode.map((x: any) => [String(x.mode), num(x.amount)] as [string, number]),
						stock: d.stock_by_status.map((x: any) => [String(x.status), num(x.count)] as [string, number]),
						usage: d.product_usage && typeof d.product_usage === "object"
							? { high: usageRows(d.product_usage.high_use, "h"), low: usageRows(d.product_usage.low_use, "l") }
							: null
					}
				});
			})
			.catch(() => { if (live) setGot(null); });
		return () => { live = false; };
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [skip, key, from, to, branchId, ...changes]);

	// Figures fetched for another range or branch are not shown while the right ones load.
	return !skip && got?.key === key ? got.stats : null;
}
