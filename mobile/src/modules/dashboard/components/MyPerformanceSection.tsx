import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { DateField } from "@/common/components/ui/Fields";
import type { IconName } from "@/common/components/ui/Icon";
import { Kv } from "@/common/components/ui/Kv";
import { Panel, SectionHead, StatTiles } from "@/common/components/ui/Pipeline";
import { TODAY } from "@/common/config/appConfig";
import { useCan } from "@/common/hooks/useLookups";
import type { ColorName } from "@/common/theme/tokens";
import { useTheme } from "@/common/theme/ThemeProvider";
import { money } from "@/common/utils/format";
import { openTab } from "@/common/utils/openTab";
import { useAppSelector } from "@/store/hooks";

import { useMyPerformance } from "../hooks/useMyPerformance";

type Card = { label: string; value: string | number; icon: IconName; color: ColorName; badge?: string; hint?: string; onPress?: () => void };

// Two cards to a row so long money figures fit.
export function Cards({ items }: { items: Card[] }) {
	const rows: Card[][] = [];
	for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
	return (
		<View style={{ gap: 10 }}>
			{rows.map((r) => <StatTiles key={r[0].label} items={r} />)}
		</View>
	);
}

/**
 * True when the signed-in role gets "My performance": it has Sales, Bookings, Invoices or Discounts. Alterations alone (a Tailoring
 * role) does not: as on the website, its dashboard shows New / In progress / Done alterations under "Your work" instead.
 * A role that has one of those modules and Alterations still gets the "Alterations done" card here.
 */
export const MY_PERFORMANCE_MODULES = ["Sales", "Booking", "Invoice", "Discount"];
export function useShowsMyPerformance() {
	const can = useCan();
	return MY_PERFORMANCE_MODULES.some((m) => can(m));
}

// "My performance": the signed-in person's own sales, bookings, billing, discounts and alterations for a From / To range,
// with the pending payments they still have to collect. Each card appears only for a module the role may view.
// Used by the role dashboard and, for managers (any role with Reports that is not Super Admin / Admin), by the business dashboard.
export default function MyPerformanceSection() {
	const { colors } = useTheme();
	const can = useCan();
	const staff = useAppSelector((s) => s.staff.staff);
	const userId = useAppSelector((s) => s.settings.userId);
	// The month so far (the 1st of this month to today), the range the website's "My performance" opens on.
	const [from, setFrom] = useState(TODAY.slice(0, 8) + "01");
	const [to, setTo] = useState(TODAY);

	const sales = can("Sales"), booking = can("Booking"), invoice = can("Invoice"), discount = can("Discount"), alteration = can("Alteration");
	const show = sales || booking || invoice || discount;
	const me = staff.find((x) => x.id === userId);

	const { data, error, loading } = useMyPerformance(from, to, show);
	const f = error ? null : data?.figures;
	const v = (x: string | number | null | undefined) => (loading || !f || x === undefined ? "..." : String(x));
	const openBookings = () => openTab("bookings", { status: "booked", k: String(Date.now()) });

	if (!show) return null;

	// The count under each figure, worded as the website words it; shown only once the figures are in.
	const ready = !loading && !!f;
	const hint = (text: () => string) => (ready ? text() : undefined);
	const count = (x: number, one: string, many: string) => x + " " + (x === 1 ? one : many);

	const mineCards: Card[] = [
		...(sales ? [{ label: "Total sales", value: v(f && money(f.total_sales)), hint: hint(() => count(f!.sales_count, "product sale", "product sales")), icon: "bag" as IconName, color: "primary" as ColorName }] : []),
		...(booking ? [
			{ label: "Bookings handled", value: v(f?.bookings_handled), hint: hint(() => "Value " + money(f!.booking_value)), icon: "calendar" as IconName, color: "primary" as ColorName, onPress: openBookings },
			{ label: "Completed", value: v(f?.bookings_completed), hint: hint(() => f!.bookings_open + " still open"), icon: "check" as IconName, color: "primary" as ColorName }
		] : []),
		...(invoice ? [
			{ label: "Total billing", value: v(f && money(f.total_billing)), hint: hint(() => count(f!.invoices_count, "invoice", "invoices")), icon: "receipt" as IconName, color: "primary" as ColorName, onPress: () => router.push("/invoices") },
			{ label: "Collected", value: v(f && money(f.amount_collected)), icon: "wallet" as IconName, color: "primary" as ColorName, badge: "₹" },
			{ label: "Pending amount", value: v(f && money(f.pending_amount)), hint: hint(() => count(f!.pending_invoices, "invoice", "invoices") + " unpaid"), icon: "clock" as IconName, color: "primary" as ColorName }
		] : []),
		...(discount ? [{ label: "Discounts given", value: v(f && money(f.discounts_given)), hint: hint(() => f!.discounts_count + " approved"), icon: "wallet" as IconName, color: "primary" as ColorName, onPress: () => router.push("/discounts") }] : []),
		...(alteration ? [{ label: "Alterations done", value: v(f && f.alterations_completed + " / " + f.alterations_assigned), icon: "scissors" as IconName, color: "primary" as ColorName, onPress: () => router.push({ pathname: "/alterations", params: { tab: "completed" } }) }] : [])
	];

	return (
		<>
			<SectionHead title={"My performance" + (me?.role ? " - " + me.role : "")} />
			<View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
				<View style={{ flex: 1 }}><DateField req label="From Date" value={from} max={to} onChange={(x) => { setFrom(x); if (x > to) setTo(x); }} /></View>
				<View style={{ flex: 1 }}><DateField req label="To Date" value={to} min={from} max={TODAY} onChange={(x) => { setTo(x); if (x < from) setFrom(x); }} /></View>
			</View>
			{error ? <AppText size="sm" style={{ color: colors.danger, marginBottom: 8 }}>{error}</AppText> : null}
			<Cards items={mineCards} />
			{invoice ? (
				<>
					<SectionHead title="Pending payments to collect" />
					<Panel>
						{data && !error && data.pending_invoices?.length ? data.pending_invoices.map((p, i, a) => <Kv key={p.invoice_number} label={p.invoice_number + (p.customer_name ? " · " + p.customer_name : "")} value={money(p.balance_amount)} last={i === a.length - 1} />) : <AppText color="muted">{loading ? "Loading..." : error ? "Could not load pending payments" : "No pending payments"}</AppText>}
					</Panel>
				</>
			) : null}
		</>
	);
}
