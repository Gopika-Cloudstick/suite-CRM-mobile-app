import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Card } from "@/common/components/ui/Card";
import { Banner, BarList } from "@/common/components/ui/Feedback";
import { Kv } from "@/common/components/ui/Kv";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { RANGES, RangeSelect } from "@/common/components/ui/RangeChips";
import { Funnel, Label, StatStrip, TaskRow } from "@/common/components/ui/Pipeline";
import { useBookings, useCan, useCustomers, useInScope, useScopedGarments } from "@/common/hooks/useLookups";
import { inRange as inRangeOf, rangeFrom } from "@/common/utils/range";
import { PAY_MODES, TODAY } from "@/common/config/appConfig";
import { accountSummary } from "@/modules/accounts/utils/accounts";
import { useAppSelector } from "@/store/hooks";
import { openTab } from "@/common/utils/openTab";
import { setRentalsQuery } from "@/modules/rentals/utils/rentalsUi";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dshort, money } from "@/common/utils/format";
import { statusOf } from "@/common/utils/status";
import type { ColorName } from "@/common/theme/tokens";
import { isDueToday, isOverdue as transferOverdue } from "@/modules/transfers/utils/transferUi";
import { useRentalQueues } from "@/modules/rentals/hooks/useRentalQueues";
import { useDashboardStats } from "../hooks/useDashboardStats";

const lakh = (n: number) => (n >= 100000 ? "₹" + (n / 100000).toFixed(2) + "L" : "₹" + Math.round(n).toLocaleString("en-IN"));

export default function DashboardPage() {
	const { colors } = useTheme();
	const bookings = useBookings();
	const garments = useScopedGarments();
	const [range, setRange] = useState("7d");
	// Same lists the Delivery & Return tabs show, so a card number always matches the tab it opens.
	const queues = useRentalQueues();

	// Money in: worked out from the bookings and sales in view, for the chosen range (today, 7 days, ... up to today).
	const inBranch = useInScope();
	const can = useCan();
	const allTransfers = useAppSelector((s) => s.transfers.transfers);
	const branchList = useAppSelector((s) => s.branches.branches);
	const sales = useAppSelector((s) => s.sales.sales);
	const inRange = (d: string) => inRangeOf(range, d);
	// Same figures as the Accounts page for the chosen range: invoices that are not cancelled or replaced, and money received less refunds.
	// Security deposits are held money, not takings, so they are left out here.
	const summary = useMemo(
		() => accountSummary(bookings.map((b) => ({ ...b, deposit: null })), sales.filter((x) => inBranch(x.branch)), [], { from: rangeFrom(range), to: TODAY, branch: "" }),
		[bookings, sales, inBranch, range]
	);
	const saleTotal = sales.filter((x) => x.status === "completed" && inBranch(x.branch) && inRange(x.date)).reduce((s, x) => s + (x.total ?? x.items.reduce((t, i) => t + i[1] * i[2], 0)), 0);
	const billed = summary.billing + saleTotal;
	const collected = summary.net;
	const byMode: Record<string, number> = {};
	summary.byMode.forEach((m) => { byMode[m.mode] = m.net; });
	const k = [billed, billed, collected];
	const pct = billed > 0 ? Math.max(0, Math.min(100, Math.round((collected / billed) * 100))) : 0;
	// The website's own figures for these two lists (same server call, date range and branch), so both apps always agree. The sums above are the fallback when the server cannot be reached.
	const server = useDashboardStats(range, bookings, sales, garments);
	const payRows: [string, number][] = server ? server.payments.map(([m, a]) => [PAY_MODES.find(([key, l]) => key === m || l.toLowerCase() === m.toLowerCase())?.[1] ?? statusOf(m)[0], a]) : PAY_MODES.map(([key, label]) => [label, byMode[key] ?? 0]);
	const over = queues.overdue;
	const out = queues.return;
	const dels = queues.deliver;
	const fresh = bookings.filter((b) => b.status === "booked");
	const stock: Record<string, number> = {};
	// Only garments in use: switched-off ones are not stock.
	const inUse = garments.filter((g) => g.active);
	inUse.forEach((g) => { stock[g.status] = (stock[g.status] || 0) + 1; });
	const stockRows: [string, number][] = (server ? server.stock : Object.entries(stock)).map(([st, n]) => [statusOf(st)[0], n]);
	// Usage is judged against the average of the garments still in rotation (retired ones are left out of the comparison):
	// high-use is above it, low-use is at or below it, so no garment can appear in both lists.
	const rotation = inUse.filter((g) => g.status !== "retired");
	const avgRents = rotation.length ? rotation.reduce((s, g) => s + g.rents, 0) / rotation.length : 0;
	const highUse = rotation.filter((g) => g.rents > avgRents).sort((a, b) => b.rents - a.rents).slice(0, 4);
	const lowUse = rotation.filter((g) => g.rents <= avgRents).sort((a, b) => a.rents - b.rents).slice(0, 3);

	// Drill-down from a card: clear the search / filters left over from an earlier visit so the page lists exactly the records the card counted.
	const openQueue = (tab: "rentals" | "returns" | "overdue", search = "") => { setRentalsQuery(search); openTab(tab); };
	const rangeLabel = (RANGES.find(([r]) => r === range)?.[1] ?? "").toLowerCase();

	const customers = useCustomers();
	const nameOf = (id: string) => customers.find((c) => c.id === id)?.name ?? id;
	// Each task knows which Delivery & Return page lists it, so a tap opens that page filtered to the booking.
	type Tab = "rentals" | "returns" | "overdue";
	const tasks = [
		...over.map((b) => ({ id: b.id, tab: "overdue" as Tab, name: nameOf(b.cust), sub: b.id + " · return overdue", value: "Late", color: "danger" as ColorName })),
		...dels.map((b) => ({ id: b.id, tab: "rentals" as Tab, name: nameOf(b.cust), sub: b.id + " · hand over", value: dshort(b.pickup), color: "statusReady" as ColorName })),
		...out.map((b) => ({ id: b.id, tab: "returns" as Tab, name: nameOf(b.cust), sub: b.id + " · collect return", value: dshort(b.ret), color: "statusDelivered" as ColorName }))
	];
	// "View all" / "Needs action" open the most urgent page that has records: overdue, then hand over, then collect return.
	const openFirstQueue = () => openQueue(over.length ? "overdue" : dels.length ? "rentals" : "returns");


	// Garments on loan to another branch that are due back today or are late (the website shows the same alert).
	const idOfBranch = (name: string) => branchList.find((b) => b.name === name)?.id;
	const loansDue = can("Stock transfer") ? allTransfers.filter((t) => t.kind === "garment" && (transferOverdue(t) || isDueToday(t)) && (inBranch(idOfBranch(t.from)) || inBranch(idOfBranch(t.to)))) : [];

	const overview = (
		<>
			{loansDue.length ? (
				<View style={{ marginBottom: 12 }}>
					<Banner color="warning" title={`Garment transfers to return (${loansDue.length})`} text={loansDue.map((t) => `${t.name} (${t.code}) on loan from ${t.from} to ${t.to} ${isDueToday(t) ? "is due back today" : "was due back on " + dshort(t.expected) + " and is overdue"}`).join("\n")} />
				</View>
			) : null}
			<Label title="Pipeline" right={fresh.length + dels.length + out.length + over.length + " active"} />
			<Funnel
				stages={[
					// Booked has no queue page: it opens Bookings with the Booked status filter (k re-applies it on every tap).
					{ label: "Booked", n: fresh.length, color: "statusBooked", onPress: () => openTab("bookings", { status: "booked", k: String(Date.now()) }) },
					{ label: "Ready", n: dels.length, color: "statusReady", onPress: () => openQueue("rentals") },
					{ label: "Out", n: out.length, color: "statusDelivered", onPress: () => openQueue("returns") },
					{ label: "Overdue", n: over.length, color: "danger", onPress: () => openQueue("overdue") }
				]}
			/>
			<Label title="Summary" right={<RangeSelect value={range} onChange={setRange} />} />
			<View>
				<StatStrip items={[
					{ label: "Needs action", value: tasks.length, onPress: openFirstQueue },
					{ label: "Billed", value: lakh(k[1]) },
					{ label: "Collected", value: lakh(k[2]), color: "success" }
				]} />
				<View style={{ marginTop: 8, gap: 2 }}>
					<AppText size="sm" color="muted"><AppText size="sm" weight="semibold" color="muted">Needs action:</AppText> rentals to hand over, collect back or overdue right now ({dels.length} to hand over, {out.length} to collect, {over.length} overdue).</AppText>
					<AppText size="sm" color="muted"><AppText size="sm" weight="semibold" color="muted">Billed:</AppText> invoiced on bookings plus completed sales, {rangeLabel}.</AppText>
					<AppText size="sm" color="muted"><AppText size="sm" weight="semibold" color="muted">Collected:</AppText> payments received less refunds, {rangeLabel} ({pct}% of billed).</AppText>
				</View>
			</View>
			<Label title="Today" right={tasks.length} />
			{tasks.slice(0, 4).map((t, i, arr) => <TaskRow key={t.id} title={t.name} sub={t.sub} value={t.value} color={t.color} last={i === arr.length - 1} onPress={() => openQueue(t.tab, t.id)} />)}
			{tasks.length ? <Pressable onPress={openFirstQueue} accessibilityRole="button" style={{ minHeight: 44, justifyContent: "center" }}><AppText size="md" weight="semibold" color="link">View all</AppText></Pressable> : <AppText color="muted" style={{ paddingVertical: 12 }}>Nothing needs action right now.</AppText>}
			<Label title="Money in" right={<RangeSelect value={range} onChange={setRange} />} />
			<View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
				<AppText size="display" weight="semibold">{lakh(k[2])}</AppText>
				<AppText size="md" color="muted">collected of {lakh(k[1])} billed</AppText>
			</View>
			<View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: "hidden", marginTop: 10 }}><View style={{ width: pct + "%", height: "100%", backgroundColor: colors.success }} /></View>
			<AppText size="sm" color="muted" style={{ marginTop: 6 }}>{pct}% collected</AppText>
			<Label title="Payment collection by mode" />
			<Card style={{ marginTop: 0 }}><BarList rows={payRows} fmt={money} /></Card>
			<Label title="Stock by status" />
			<Card style={{ marginTop: 0 }}><BarList rows={stockRows} fmt={String} /></Card>
			<Label title="High-use products" />
			<Card style={{ marginTop: 0 }}>{highUse.length ? highUse.map((g, i, a) => <Kv key={g.id} label={g.name} value={g.rents + " rentals"} last={i === a.length - 1} />) : <AppText color="muted">No product is rented more than the average ({avgRents.toFixed(1)} rentals).</AppText>}</Card>
			<Label title="Low-use products" />
			<Card style={{ marginTop: 0 }}>{lowUse.length ? lowUse.map((g, i, a) => <Kv key={g.id} label={g.name} value={g.rents + " rentals"} last={i === a.length - 1} />) : <AppText color="muted">No low-use products.</AppText>}</Card>
		</>
	);

	return (
		<>
			<Screen title="Dashboard" root right={<HeaderAction icon="plus" label="New booking" onPress={() => router.push("/booking/new")} />}>
				{overview}
			</Screen>
		</>
	);
}
