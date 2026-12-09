import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { GroupHead, SearchFilter } from "@/common/components/ui/FindList";
import { Empty } from "@/common/components/ui/Empty";
import { exportQuery } from "@/common/api/exporter";
import { bookingFilters } from "@/common/utils/exportFilters";
import { ExportAction } from "@/common/components/ui/ExportAction";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { Icon } from "@/common/components/ui/Icon";
import { StatTiles } from "@/common/components/ui/Pipeline";
import { useBookings, useCan, useCfg, useCustomers } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import type { ColorName } from "@/common/theme/tokens";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { BookingRow } from "../components/BookingRow";
import { statusOf } from "@/common/utils/status";
import { useActiveTabBy } from "@/common/utils/tabState";
import { useTabParams } from "@/common/utils/tabParams";
import { BookingFiltersSheet } from "../components/BookingFiltersSheet";
import { defaultFilters, setFilters } from "../store/bookingSlice";
import type { Booking } from "../types/booking.types";
import { isOverdue, payStatus } from "../utils/bookingMath";

const bkNo = (b: Booking) => parseInt(b.id.replace(/\D/g, ""), 10) || 0;

type Row = { key: string; kind: "head"; label: string; sub: string; tone?: ColorName } | { key: string; kind: "card"; booking: Booking } | { key: string; kind: "tiles" } | { key: string; kind: "empty" };

// Group order of the Find design: what needs attention first.
// "active" is not a booking status but the dashboard's Active total: booked + ready to deliver + delivered (out with customers, late ones included).
const ACTIVE = ["booked", "ready_to_deliver", "delivered"];
const BOOKING_STATUSES = ["active", "booked", "ready_to_deliver", "delivered", "returned", "cancelled", "overdue"];
const matchesStatus = (b: Booking, status: string, late: boolean) => status === "all" || (status === "overdue" ? late : status === "active" ? ACTIVE.includes(b.status) : b.status === status);

const GROUPS =["overdue", "ready_to_deliver", "booked", "delivered", "returned", "cancelled"];

export default function BookingsPage() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const bookings = useBookings();
	const customers = useCustomers();
	const can = useCan();
	const filters = useAppSelector((s) => s.bookings.filters);
	const staffList = useAppSelector((s) => s.staff.staff);
	// The dashboard opens this page with ?status=booked; k changes on every tap so the same card re-applies its filter.
	const params = useTabParams("bookings");
	const [status, setStatus] = useState(params.status && BOOKING_STATUSES.includes(params.status) ? params.status : "all");
	const [query, setQuery] = useState("");
	const [applied, setApplied] = useState(params.k);
	if (params.k !== applied) {
		setApplied(params.k);
		setQuery("");
		if (params.status && BOOKING_STATUSES.includes(params.status)) setStatus(params.status);
	}
	const [open, setOpen] = useState(false);

	// Bookings always opens on every record. A status picked here (a tile, the filter sheet, a dashboard card) and any other
	// filter only last while this page is the one in front: leaving for another main page clears them, so coming back never
	// shows a list that is already narrowed down. Pages pushed over this one (a booking) do not count as leaving.
	const here = useActiveTabBy((p) => p === 1);
	const wasHere = useRef(here);
	useEffect(() => {
		const leaving = wasHere.current && !here;
		wasHere.current = here;
		if (!leaving) return;
		// Wait for the swipe to finish: rebuilding this whole list while the pager is still sliding is what made the slide stall.
		const t = setTimeout(() => {
			setStatus("all");
			setQuery("");
			dispatch(setFilters(defaultFilters));
		}, 450);
		return () => clearTimeout(t);
	}, [here, dispatch]);

	const filterCount = [filters.pay, filters.staff, filters.branch, filters.from, filters.to, filters.bulk, filters.overdue, filters.pending, filters.sort !== "day"].filter(Boolean).length;

	// Every filter except the status: the tiles count within this, so they always agree with the list under the same search and filters
	// (and a tile never drops to 0 just because another status is the one selected).
	const matched = useMemo(() => {
		const q = query.toLowerCase();
		const cust = (id: string) => customers.find((c) => c.id === id)!;
		let list = bookings.filter((b) => {
			const c = cust(b.cust);
			return (b.id + c.name + c.phone + (b.invoice?.no ?? "")).toLowerCase().includes(q);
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
		return list;
	}, [bookings, customers, query, filters, cfg]);

	const cards = useMemo<Row[]>(() => {
		const cust = (id: string) => customers.find((c) => c.id === id)!;
		let list = matched.filter((b) => matchesStatus(b, status, isOverdue(b, cfg)));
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
	}, [matched, customers, status, filters.sort, cfg]);
	// The stat tiles are the first row of the list (not part of the pinned header), so they scroll away with it instead of floating over the rows.
	const rows: Row[] = [{ key: "tiles", kind: "tiles" }, ...cards, ...(cards.length ? [] : [{ key: "empty", kind: "empty" } as Row])];

	const count = (k: string) => matched.filter((b) => (k === "overdue" ? isOverdue(b, cfg) : b.status === k)).length;

	const pinned = (
		<View style={{ gap: 8 }}>
			<SearchFilter value={query} onChange={setQuery} placeholder="Name, code or garment" onFilter={() => setOpen(true)} active={filterCount > 0 || status !== "all"} />
		</View>
	);

	const tiles = (
		<View style={{ marginBottom: 4 }}>
			<StatTiles items={[
				{ label: "Booked", value: count("booked"), icon: "calendar", color: "primary", active: status === "booked", onPress: () => setStatus((c) => (c === "booked" ? "all" : "booked")) },
				{ label: "Ready", value: count("ready_to_deliver"), icon: "check", color: "primary", active: status === "ready_to_deliver", onPress: () => setStatus((c) => (c === "ready_to_deliver" ? "all" : "ready_to_deliver")) },
				{ label: "Overdue", value: count("overdue"), icon: "alert", color: "primary", active: status === "overdue", onPress: () => setStatus((c) => (c === "overdue" ? "all" : "overdue")) }
			]} />
		</View>
	);
	const emptyNote = (
		<View style={{ alignItems: "center", paddingVertical: 32, gap: 12 }}>
			<Icon name="calendar" size={24} color={colors.muted} />
			<Empty title="No bookings match" text="Try another filter or clear the search." />
		</View>
	);

	return (
		<>
		<Screen
			title="Bookings"
			root
			pinned={pinned}
			right={<><ExportAction path="/booking" name="bookings" title="Download bookings" query={exportQuery({ search: query.trim(), status: status === "all" ? "" : status, payment_status: filters.pay, assigned_staff_id: filters.staff ? staffList.find((m) => m.name === filters.staff)?.id : "", branch_id: filters.branch, [filters.dateBy + "_from"]: filters.from, [filters.dateBy + "_to"]: filters.to, is_bulk: filters.bulk, overdue: filters.overdue, pending_returns: filters.pending, filters: bookingFilters({ search: query.trim(), status, payment: filters.pay, dates: [[({ booking: "Booking date", pickup: "Pickup date", return: "Return date", billing: "Billing date" } as const)[filters.dateBy], filters.from, filters.to]], bulk: filters.bulk, overdue: filters.overdue, pending: filters.pending }) })} />{can("Booking", "change") ? <HeaderAction icon="plus" label="New booking" onPress={() => router.push("/booking/new")} /> : null}</>}
			list={{
				data: rows,
				keyOf: (r) => r.key,
				joined: true,
				isHead: (r) => r.kind !== "card",
				render: (r) => {
					if (r.kind === "tiles") return tiles;
					if (r.kind === "empty") return emptyNote;
					if (r.kind === "head") return <GroupHead title={r.label} count={r.sub} tone={r.tone} first={rows[1] === r} />;
					return <BookingRow booking={r.booking} />;
				}
			}}
		/>
		<BookingFiltersSheet visible={open} value={filters} status={status} onStatus={setStatus} onClose={() => setOpen(false)} onApply={(f) => dispatch(setFilters(f))} />
		</>
	);
}
