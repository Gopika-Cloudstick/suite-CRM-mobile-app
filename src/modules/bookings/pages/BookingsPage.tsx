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
import { useBookings, useCfg, useCustomers } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { addDays, dshort } from "@/common/utils/format";
import { TODAY } from "@/common/config/appConfig";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { BookingCard } from "../components/BookingCard";
import { BookingFiltersSheet } from "../components/BookingFiltersSheet";
import { setFilters } from "../store/bookingSlice";
import type { Booking } from "../types/booking.types";
import { BUCKETS, bkBucket, isOverdue, payStatus } from "../utils/bookingMath";

type Row = { key: string; kind: "head"; label: string; sub: string } | { key: string; kind: "card"; booking: Booking };

export default function BookingsPage() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const bookings = useBookings();
	const customers = useCustomers();
	const filters = useAppSelector((s) => s.bookings.filters);
	const [status, setStatus] = useState("all");
	const [query, setQuery] = useState("");
	const [open, setOpen] = useState(false);

	const count = (fn: (b: Booking) => boolean) => bookings.filter(fn).length;
	const filterCount = [filters.pay, filters.staff, filters.from, filters.to, filters.bulk, filters.overdue, filters.pending, filters.sort !== "day"].filter(Boolean).length;

	const rows = useMemo<Row[]>(() => {
		const q = query.toLowerCase();
		const cust = (id: string) => customers.find((c) => c.id === id)!;
		let list = bookings.filter((b) => {
			const c = cust(b.cust);
			return (status === "all" || (status === "overdue" ? isOverdue(b, cfg) : b.status === status)) && (b.id + c.name + c.phone).toLowerCase().includes(q);
		});
		if (filters.pay) list = list.filter((b) => payStatus(b) === filters.pay);
		if (filters.staff) list = list.filter((b) => b.staff === filters.staff);
		if (filters.bulk) list = list.filter((b) => b.bulk);
		if (filters.overdue) list = list.filter((b) => isOverdue(b, cfg));
		if (filters.pending) list = list.filter((b) => b.status === "delivered");
		const field = ({ booking: "booked", pickup: "pickup", return: "ret", billing: "booked" } as const)[filters.dateBy];
		if (filters.from) list = list.filter((b) => b[field] >= filters.from);
		if (filters.to) list = list.filter((b) => b[field] <= filters.to);
		const sorts: Record<string, (a: Booking, b: Booking) => number> = {
			day: (a, b) => BUCKETS.indexOf(bkBucket(a)) - BUCKETS.indexOf(bkBucket(b)) || a.pickup.localeCompare(b.pickup),
			newest: (a, b) => b.id.localeCompare(a.id),
			pickup_asc: (a, b) => a.pickup.localeCompare(b.pickup),
			pickup_desc: (a, b) => b.pickup.localeCompare(a.pickup),
			customer: (a, b) => cust(a.cust).name.localeCompare(cust(b.cust).name)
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
				<SearchBox flat value={query} onChangeText={setQuery} placeholder="Name, phone or booking no." />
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
			fab={{ label: "New booking", onPress: () => router.push("/booking/new") }}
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
