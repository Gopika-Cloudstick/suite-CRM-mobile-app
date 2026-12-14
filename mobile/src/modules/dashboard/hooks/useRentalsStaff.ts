import { useCallback, useEffect, useState } from "react";

import { api } from "@/common/api/client";
import { useScope } from "@/common/hooks/useLookups";

export interface OverdueRental {
	booking_id: number;
	booking_number: string;
	customer_name: string;
	customer_phone?: string;
	branch_name?: string;
	expected_return_date?: string;
	late_days: number;
}

export interface StaffPerformanceRow {
	staff_id: number;
	staff_name: string;
	bookings: number;
	booking_value: number;
	sales_count: number;
	sales_value: number;
	discounts_given: number;
	alterations_completed: number;
	alterations_assigned: number;
}

export interface RentalsStaff {
	overdue: { items: OverdueRental[]; count: number };
	staff: StaffPerformanceRow[];
}

const num = (v: unknown) => Number(v) || 0;

// The website's Dashboard "Rentals and staff" tab: its two tables come from the same GET /users/:id/dashboard call, for the same
// From / To range and branch (a login bound to one branch is never sent a branch_id, exactly like the website and useDashboardStats).
// "overdue_rentals" is { items, count }: the server may list fewer items than it counts, which the page says in the table title.
// Results are tied to the range and branch they were fetched for, so stale figures are shown as loading, never as the new ones.
export function useRentalsStaff(from: string, to: string) {
	const { branchId, isBound } = useScope();
	const branch = isBound ? "" : branchId;
	const key = from + "|" + to + "|" + branch;
	const [tick, setTick] = useState(0);
	const [got, setGot] = useState<{ key: string; tick: number; data: RentalsStaff | null; error: string } | null>(null);

	useEffect(() => {
		let live = true;
		api.get("/dashboard", { from, to, branch_id: branch || undefined })
			.then((r) => {
				if (!live) return;
				const d = r?.data ?? r?.message ?? {};
				const items: any[] = Array.isArray(d?.overdue_rentals?.items) ? d.overdue_rentals.items : [];
				const staff: any[] = Array.isArray(d?.staff_performance) ? d.staff_performance : [];
				setGot({
					key, tick, error: "",
					data: {
						overdue: {
							count: num(d?.overdue_rentals?.count ?? items.length),
							items: items.map((x) => ({
								booking_id: num(x.booking_id),
								booking_number: String(x.booking_number ?? ""),
								customer_name: String(x.customer_name ?? ""),
								customer_phone: x.customer_phone ? String(x.customer_phone) : undefined,
								branch_name: x.branch_name ? String(x.branch_name) : undefined,
								expected_return_date: x.expected_return_date ? String(x.expected_return_date) : undefined,
								late_days: num(x.late_days)
							}))
						},
						staff: staff.map((x) => ({
							staff_id: num(x.staff_id),
							staff_name: String(x.staff_name ?? ""),
							bookings: num(x.bookings),
							booking_value: num(x.booking_value),
							sales_count: num(x.sales_count),
							sales_value: num(x.sales_value),
							discounts_given: num(x.discounts_given),
							alterations_completed: num(x.alterations_completed),
							alterations_assigned: num(x.alterations_assigned)
						}))
					}
				});
			})
			.catch((e) => { if (live) setGot({ key, tick, data: null, error: e?.message || "Could not load the dashboard" }); });
		return () => { live = false; };
	}, [key, from, to, branch, tick]);

	const reload = useCallback(() => setTick((t) => t + 1), []);
	const cur = got?.key === key && got.tick === tick ? got : null;
	return { data: cur?.data ?? null, error: cur?.error ?? "", loading: !cur, reload };
}
