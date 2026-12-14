import { useState, type ReactNode } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { ScrollView as GHScrollView } from "react-native-gesture-handler";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { DateField } from "@/common/components/ui/Fields";
import { TODAY } from "@/common/config/appConfig";
import { useAllBookings, useBranch, useScope } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { spacing } from "@/common/theme/tokens";
import { dfmt, money } from "@/common/utils/format";

import { useRentalsStaff, type OverdueRental, type StaffPerformanceRow } from "../hooks/useRentalsStaff";

// The tallest a table's rows area gets (about six records) before its rows scroll up and down inside it.
const ROWS_MAX_HEIGHT = 380;

interface Col<T> { key: string; label: string; width: number; right?: boolean; render: (row: T) => ReactNode }

// One table of this page. It scrolls both ways inside its card: swipe left and right to reach every column (the heading row moves
// with the rows), and up and down to reach every record (the rows scroll under a heading row that stays in place). The rows area is
// a fixed height of about six records, so a long list scrolls inside the table instead of stretching the page. Columns have a fixed
// width and are stretched to fill the card when they are narrower than it. Scroll bars are hidden; a hint under the table says
// which ways there is more to see. Both scrollers are gesture-handler scroll views (like the Reports table), the up-and-down one
// nested inside the sideways one, so each drag goes to the direction it was made in.
function DataTable<T>({ columns, rows, rowKey, empty, onRowPress, canPress }: { columns: Col<T>[]; rows: T[]; rowKey: (row: T) => string; empty: string; onRowPress?: (row: T) => void; canPress?: (row: T) => boolean }) {
	const { colors } = useTheme();
	const { height } = useWindowDimensions();
	const [boxW, setBoxW] = useState(0);
	const [rowsH, setRowsH] = useState(0);
	if (!rows.length) return <View style={{ padding: spacing.s4 }}><Empty title={empty} text="Nothing matches the selected dates." /></View>;
	const bodyMax = Math.round(Math.min(ROWS_MAX_HEIGHT, height * 0.45));
	const natural = columns.reduce((n, c) => n + c.width, 0);
	const grow = boxW > natural ? boxW / natural : 1;
	const tableW = Math.max(columns.reduce((n, c) => n + Math.floor(c.width * grow), 0), boxW);
	const sideways = boxW > 0 && natural > boxW;
	const upDown = rowsH > bodyMax + 1;
	const cell = (c: Col<T>, content: ReactNode, head?: boolean) => (
		<View key={c.key} style={{ width: Math.floor(c.width * grow), paddingVertical: 10, paddingHorizontal: 10, justifyContent: head ? "flex-end" : "center" }}>
			{typeof content === "string" || typeof content === "number"
				? <AppText size="sm" weight={head ? "bold" : "regular"} color={head ? "muted" : "text"} align={c.right ? "right" : "left"} numberOfLines={head ? undefined : 2}>{content}</AppText>
				: content}
		</View>
	);
	const line = { flexDirection: "row", width: tableW, borderBottomWidth: 1, borderBottomColor: colors.border } as const;
	const hint = [sideways ? "swipe sideways to see all " + columns.length + " columns" : "", upDown ? "scroll up and down to see all " + rows.length + " records" : ""].filter(Boolean).join(", ");
	return (
		<View onLayout={(e) => setBoxW(Math.floor(e.nativeEvent.layout.width))}>
			<GHScrollView horizontal nestedScrollEnabled directionalLockEnabled bounces={false} showsHorizontalScrollIndicator={false}>
				<View style={{ width: tableW }}>
					<View style={[line, { backgroundColor: colors.surface2 }]}>{columns.map((c) => cell(c, c.label, true))}</View>
					<GHScrollView
						nestedScrollEnabled
						directionalLockEnabled
						bounces={false}
						showsVerticalScrollIndicator={false}
						style={{ maxHeight: bodyMax, flexGrow: 0 }}
						onContentSizeChange={(_w, h) => setRowsH(Math.round(h))}
					>
						{rows.map((r) => onRowPress && (!canPress || canPress(r)) ? (
							<Pressable key={rowKey(r)} accessibilityRole="button" onPress={() => onRowPress(r)} style={({ pressed }) => [line, { backgroundColor: pressed ? colors.surface2 : "transparent" }]}>
								{columns.map((c) => cell(c, c.render(r)))}
							</Pressable>
						) : (
							<View key={rowKey(r)} style={line}>{columns.map((c) => cell(c, c.render(r)))}</View>
						))}
					</GHScrollView>
				</View>
			</GHScrollView>
			{hint ? <AppText size="xs" color="muted" align="center" style={{ paddingVertical: 6, paddingHorizontal: 12 }}>{hint[0].toUpperCase() + hint.slice(1)}</AppText> : null}
		</View>
	);
}

// The website's Dashboard "Rentals and staff" tab, as a page of its own: the Overdue rentals and Staff performance tables, for a
// From / To range (the first of the month to today, as on the website) and the branch being worked in.
export default function RentalsStaffPage() {
	const { colors } = useTheme();
	const scope = useScope();
	const branch = useBranch();
	const [from, setFrom] = useState(TODAY.slice(0, 8) + "01");
	const [to, setTo] = useState(TODAY);
	const { data, error, loading, reload } = useRentalsStaff(from, to);
	// A booking opens only once it is in the app's synced list (the booking screen reads it from there), never on "Booking not found".
	const bookings = useAllBookings();
	const known = (no: string) => bookings.some((b) => b.id === no);

	const overdueCols: Col<OverdueRental>[] = [
		{ key: "booking", label: "Booking", width: 120, render: (r) => <AppText size="sm" weight="semibold" style={{ color: colors.link }}>{r.booking_number}</AppText> },
		{ key: "customer", label: "Customer", width: 160, render: (r) => (
			<View>
				<AppText size="sm" numberOfLines={1}>{r.customer_name}</AppText>
				{r.customer_phone ? <AppText size="xs" color="muted" numberOfLines={1}>{r.customer_phone}</AppText> : null}
			</View>
		) },
		{ key: "branch", label: "Branch", width: 120, render: (r) => r.branch_name ?? "" },
		{ key: "due", label: "Due", width: 110, render: (r) => (r.expected_return_date ? dfmt(r.expected_return_date.slice(0, 10)) : "") },
		{ key: "late", label: "Late", width: 70, right: true, render: (r) => <AppText size="sm" weight="semibold" align="right" style={{ color: colors.danger }}>{r.late_days + " d"}</AppText> }
	];
	const staffCols: Col<StaffPerformanceRow>[] = [
		{ key: "staff", label: "Staff", width: 140, render: (r) => r.staff_name },
		{ key: "bookings", label: "Bookings", width: 90, right: true, render: (r) => r.bookings },
		{ key: "booking_value", label: "Booking value", width: 120, right: true, render: (r) => money(r.booking_value) },
		{ key: "sales", label: "Sales", width: 70, right: true, render: (r) => r.sales_count },
		{ key: "sales_value", label: "Sales value", width: 120, right: true, render: (r) => money(r.sales_value) },
		{ key: "discounts", label: "Discounts", width: 110, right: true, render: (r) => money(r.discounts_given) },
		{ key: "alterations", label: "Alterations done", width: 130, right: true, render: (r) => r.alterations_completed + " / " + r.alterations_assigned }
	];

	const items = data?.overdue.items ?? [];
	const count = data?.overdue.count ?? 0;
	const overdueTitle = count > items.length ? "Overdue rentals (showing " + items.length + " of " + count + ")" : "Overdue rentals";
	const body = (table: ReactNode) => (loading
		? <View style={{ padding: spacing.s4 }}><AppText color="muted">Loading...</AppText></View>
		: error
			? <View style={{ padding: spacing.s4, gap: 10 }}><AppText size="sm" style={{ color: colors.danger }}>{error}</AppText><Button label="Retry" variant="ghost" size="sm" onPress={reload} /></View>
			: table);

	return (
		<Screen title="Rentals and Staff" onRefresh={reload}>
			<View style={{ flexDirection: "row", gap: 12, marginBottom: 6 }}>
				<View style={{ flex: 1 }}><DateField req label="From" value={from} max={to} onChange={(x) => { setFrom(x); if (x > to) setTo(x); }} /></View>
				<View style={{ flex: 1 }}><DateField req label="To" value={to} min={from} max={TODAY} onChange={(x) => { setTo(x); if (x < from) setFrom(x); }} /></View>
			</View>
			<AppText size="sm" color="muted" style={{ marginBottom: 12 }}>{scope.all ? "All branches" : branch?.name ?? ""}</AppText>

			<Card title={overdueTitle} flush>
				{body(<DataTable columns={overdueCols} rows={items} rowKey={(r) => String(r.booking_id || r.booking_number)} empty="No overdue rentals" canPress={(r) => known(r.booking_number)} onRowPress={(r) => router.push({ pathname: "/booking/[id]", params: { id: r.booking_number } })} />)}
			</Card>

			<Card title="Staff performance" flush>
				{body(<DataTable columns={staffCols} rows={data?.staff ?? []} rowKey={(r) => String(r.staff_id || r.staff_name)} empty="No staff activity" />)}
			</Card>
		</Screen>
	);
}
