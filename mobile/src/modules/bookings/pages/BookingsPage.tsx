import { useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { ChipRow } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { Icon } from "@/common/components/ui/Icon";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { useBookings, useCan, useCfg, useCustomers } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { addDays, dshort } from "@/common/utils/format";
import { TODAY } from "@/common/config/appConfig";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { BookingCard } from "../components/BookingCard";
import { BookingFiltersSheet } from "../components/BookingFiltersSheet";
import { setFilters } from "../store/bookingSlice";
import type { Booking } from "../types/booking.types";
import { BUCKETS, bkBucket, isOverdue, payStatus } from "../utils/bookingMath";

const bkNo = (b: Booking) => parseInt(b.id.replace(/\D/g, ""), 10) || 0;

type Row = { key: string; kind: "head"; label: string; sub: string } | { key: string; kind: "card"; booking: Booking };

export default function BookingsPage() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const bookings = useBookings();
	const customers = useCustomers();
	const can = useCan();
	const filters = useAppSelector((s) => s.bookings.filters);
	const [status, setStatus] = useState("all");
	const [query, setQuery] = useState("");
	const [open, setOpen] = useState(false);

	const count = (fn: (b: Booking) => boolean) => bookings.filter(fn).length;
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
			day: (a, b) => BUCKETS.indexOf(bkBucket(a)) - BUCKETS.indexOf(bkBucket(b)) || a.pickup.localeCompare(b.pickup),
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
		BUCKETS.forEach((g) => {
			const gr = list.filter((b) => bkBucket(b) === g);
			if (!gr.length) return;
			out.push({ key: "h-" + g, kind: "head", label: g, sub: g === "Today" || g === "Tomorrow" ? dshort(g === "Today" ? TODAY : addDays(TODAY, 1)) : "" });
			gr.forEach((b) => out.push({ key: b.id, kind: "card", booking: b }));
		});
		return out;
	}, [bookings, customers, status, query, filters, cfg]);

	const pinned = (
		<View>
			<View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
				<SearchBox flat value={query} onChangeText={setQuery} placeholder="Booking, invoice, name or mobile" />
				<View>
					<Button icon="filter" variant="ghost" square accessibilityLabel="Filters" onPress={() => setOpen(true)} />
					{filterCount ? (
						<View style={{ position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center" }}>
							<AppText size="xs" weight="bold" style={{ color: colors.white }}>{filterCount}</AppText>
						</View>
					) : null}
				</View>
			</View>
			<ChipRow
				value={status}
				onChange={setStatus}
				options={[["all", "All", bookings.length], ["booked", "Booked", count((b) => b.status === "booked")], ["ready_to_deliver", "Ready to deliver", count((b) => b.status === "ready_to_deliver")], ["delivered", "Delivered", count((b) => b.status === "delivered")], ["returned", "Returned", count((b) => b.status === "returned")], ["cancelled", "Cancelled", count((b) => b.status === "cancelled")], ["overdue", "Overdue", count((b) => isOverdue(b, cfg))]]}
			/>
		</View>
	);

	return (
		<>
		<Screen
			title="Bookings"
			root
			pinned={pinned}
			fab={can("Booking", "change") ? { label: "New booking", onPress: () => router.push("/booking/new") } : undefined}
			list={{
				data: rows,
				keyOf: (r) => r.key,
				gap: 20,
				render: (r) =>
					r.kind === "head" ? (
						<View style={{ flexDirection: "row", alignItems: "baseline", gap: 6, marginBottom: -8 }}>
							<AppText size="lg" weight="bold">{r.label}</AppText>
							{r.sub ? <AppText size="md" color="muted">{r.sub}</AppText> : null}
						</View>
					) : <BookingCard booking={r.booking} />,
				empty: (
					<View style={{ alignItems: "center", paddingVertical: 32, gap: 12 }}>
						<Icon name="calendar" size={28} color={colors.muted} />
						<Empty title="No bookings match" text="Try another status or clear the search." />
					</View>
				)
			}}
		/>
		<BookingFiltersSheet visible={open} value={filters} onClose={() => setOpen(false)} onApply={(f) => dispatch(setFilters(f))} />
		</>
	);
}
