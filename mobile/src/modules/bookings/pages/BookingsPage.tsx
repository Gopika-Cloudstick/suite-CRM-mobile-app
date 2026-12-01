import { useMemo, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { GroupHead, SearchFilter } from "@/common/components/ui/FindList";
import { Empty } from "@/common/components/ui/Empty";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { Icon } from "@/common/components/ui/Icon";
import { StatTiles } from "@/common/components/ui/Pipeline";
import { useBookings, useCan, useCfg, useCustomers } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import type { ColorName } from "@/common/theme/tokens";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { BookingRow } from "../components/BookingRow";
import { statusOf } from "@/common/utils/status";
import { BookingFiltersSheet } from "../components/BookingFiltersSheet";
import { setFilters } from "../store/bookingSlice";
import type { Booking } from "../types/booking.types";
import { isOverdue, payStatus } from "../utils/bookingMath";

const bkNo = (b: Booking) => parseInt(b.id.replace(/\D/g, ""), 10) || 0;

type Row = { key: string; kind: "head"; label: string; sub: string; tone?: ColorName } | { key: string; kind: "card"; booking: Booking };

// Group order of the Find design: what needs attention first.
const GROUPS = ["overdue", "ready_to_deliver", "booked", "delivered", "returned", "cancelled"];

export default function BookingsPage() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const bookings = useBookings();
	const customers = useCustomers();
	const can = useCan();
	const filters = useAppSelector((s) => s.bookings.filters);
	// The dashboard opens this page with ?status=booked; k changes on every tap so the same card re-applies its filter.
	const params = useLocalSearchParams<{ status?: string; k?: string }>();
	const STATUSES = ["booked", "ready_to_deliver", "delivered", "returned", "cancelled", "overdue"];
	const [status, setStatus] = useState(params.status && STATUSES.includes(params.status) ? params.status : "all");
	const [query, setQuery] = useState("");
	const [applied, setApplied] = useState(params.k);
	if (params.k !== applied) {
		setApplied(params.k);
		setQuery("");
		if (params.status && STATUSES.includes(params.status)) setStatus(params.status);
	}
	const [open, setOpen] = useState(false);

	const filterCount = [filters.pay, filters.staff, filters.branch, filters.from, filters.to, filters.bulk, filters.overdue, filters.pending, filters.sort !== "day"].filter(Boolean).length;

	const rows = useMemo<Row[]>(() => {
		const q = query.toLowerCase();
		const cust = (id: string) => customers.find((c) => c.id === id)!;
		let list = bookings.filter((b) => {
			const c = cust(b.cust);
			return (status === "all" || (status === "overdue" ? isOverdue(b, cfg) : b.status === status)) && (b.id + c.name + c.phone + (b.invoice?.no ?? "")).toLowerCase().includes(q);
		});
		if (filters.pay) list = list.filter((b) => payStatus(b) === filters.pay);
		if (filters.staff) list = list.filter((b) => b.staff === filters.staff);
		if (filters.branch) list = list.filter((b) => b.branch === filters.branch);
		if (filters.bulk) list = list.filter((b) => b.bulk);
		if (filters.overdue) list = list.filter((b) => isOverdue(b, cfg));
		if (filters.pending) list = list.filter((b) => b.status === "delivered");
		// Billing date is the day the invoice was made; a booking with no invoice has none and drops out of a billing-date range.
		const dayOf = (b: Booking) => (filters.dateBy === "billing" ? b.invoice?.date ?? "" : ({ booking: b.booked, pickup: b.pickup, return: b.ret } as const)[filters.dateBy]);
		if (filters.from) list = list.filter((b) => dayOf(b) !== "" && dayOf(b) >= filters.from);
		if (filters.to) list = list.filter((b) => dayOf(b) !== "" && dayOf(b) <= filters.to);
		const sorts: Record<string, (a: Booking, b: Booking) => number> = {
			day: (a, b) => a.pickup.localeCompare(b.pickup),
			newest: (a, b) => b.booked.localeCompare(a.booked) || bkNo(b) - bkNo(a),
			oldest: (a, b) => a.booked.localeCompare(b.booked) || bkNo(a) - bkNo(b),
			pickup_asc: (a, b) => a.pickup.localeCompare(b.pickup),
			pickup_desc: (a, b) => b.pickup.localeCompare(a.pickup),
			billing_new: (a, b) => (b.invoice?.date ?? "").localeCompare(a.invoice?.date ?? ""),
			billing_old: (a, b) => (a.invoice?.date ?? "9999").localeCompare(b.invoice?.date ?? "9999"),
			customer: (a, b) => cust(a.cust).name.localeCompare(cust(b.cust).name),
			customer_desc: (a, b) => cust(b.cust).name.localeCompare(cust(a.cust).name),
			phone_asc: (a, b) => cust(a.cust).phone.localeCompare(cust(b.cust).phone),
			phone_desc: (a, b) => cust(b.cust).phone.localeCompare(cust(a.cust).phone)
		};
		list = [...list].sort(sorts[filters.sort]);
		if (filters.sort !== "day") return list.map((b) => ({ key: b.id, kind: "card", booking: b }));
		const out: Row[] = [];
		const keyOf = (b: Booking) => (isOverdue(b, cfg) ? "overdue" : b.status);
		GROUPS.forEach((g) => {
			const gr = list.filter((b) => keyOf(b) === g);
			if (!gr.length) return;
			out.push({ key: "h-" + g, kind: "head", label: statusOf(g)[0], sub: String(gr.length), tone: statusOf(g)[1] });
			gr.forEach((b) => out.push({ key: b.id, kind: "card", booking: b }));
		});
		return out;
	}, [bookings, customers, status, query, filters, cfg]);

	const count = (k: string) => bookings.filter((b) => (k === "overdue" ? isOverdue(b, cfg) : b.status === k)).length;

	const pinned = (
		<SearchFilter value={query} onChange={setQuery} placeholder="Search name, code or garment" onFilter={() => setOpen(true)} active={filterCount > 0 || status !== "all"} />
	);

	return (
		<>
		<Screen
			title="Bookings"
			root
			pinned={pinned}
			right={can("Booking", "change") ? <HeaderAction icon="plus" label="New booking" onPress={() => router.push("/booking/new")} /> : undefined}
			list={{
				data: rows,
				keyOf: (r) => r.key,
				joined: true,
				isHead: (r) => r.kind === "head",
				render: (r) => r.kind === "head" ? <GroupHead title={r.label} count={r.sub} tone={r.tone} first={rows[0] === r} /> : <BookingRow booking={r.booking} />,
				empty: (
					<View style={{ alignItems: "center", paddingVertical: 32, gap: 12 }}>
						<Icon name="calendar" size={24} color={colors.muted} />
						<Empty title="No bookings match" text="Try another filter or clear the search." />
					</View>
				)
			}}
		>
			<View style={{ marginBottom: 4 }}>
				<StatTiles items={[
					{ label: "Booked", value: count("booked"), icon: "calendar", color: "primary", onPress: () => setStatus("booked") },
					{ label: "Ready", value: count("ready_to_deliver"), icon: "check", color: "primary", onPress: () => setStatus("ready_to_deliver") },
					{ label: "Overdue", value: count("overdue"), icon: "alert", color: "primary", onPress: () => setStatus("overdue") }
				]} />
			</View>
		</Screen>
		<BookingFiltersSheet visible={open} value={filters} status={status} onStatus={setStatus} onClose={() => setOpen(false)} onApply={(f) => dispatch(setFilters(f))} />
		</>
	);
}
