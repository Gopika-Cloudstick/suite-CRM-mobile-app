import { useEffect, useState } from "react";

import { api } from "@/common/api/client";
import { useScope } from "@/common/hooks/useLookups";

export interface DashboardStats {
	/** Payment collection by mode: [mode as the server names it, amount]. */
	payments: [string, number][];
	/** Stock by status: [status as the server names it, garment count]. */
	stock: [string, number][];
}

// The website's Dashboard gets "Payment collection by mode" and "Stock by status" from the server (GET /users/:id/dashboard),
// worked out once for everyone. Asking for the same numbers here, for the same date range and branch, is what keeps the
// two apps showing identical figures. null while loading or when the server cannot be reached (the screen then falls back to its own sums).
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
				setGot({
					key,
					stats: {
						payments: d.payment_by_mode.map((x: any) => [String(x.mode), Number(x.amount) || 0] as [string, number]),
						stock: d.stock_by_status.map((x: any) => [String(x.status), Number(x.count) || 0] as [string, number])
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
