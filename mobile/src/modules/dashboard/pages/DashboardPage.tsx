import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Banner, BarList } from "@/common/components/ui/Feedback";
import { Kv } from "@/common/components/ui/Kv";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { Icon } from "@/common/components/ui/Icon";
import { RANGES, RangeSelect } from "@/common/components/ui/RangeChips";
import { Funnel, Panel, SectionHead, StatTiles, TaskRow } from "@/common/components/ui/Pipeline";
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
	// Everything out with customers, late ones included: the same count the Delivered tab shows.
	const outAll = queues.delivered;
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
			<Funnel
				total={fresh.length + dels.length + outAll.length + " active"}
				onTotal={openFirstQueue}
				stages={[
					// Booked has no queue page: it opens Bookings with the Booked status filter (k re-applies it on every tap).
					{ label: "Booked", n: fresh.length, color: "statusBooked", icon: "calendar", onPress: () => openTab("bookings", { status: "booked", k: String(Date.now()) }) },
					{ label: "Ready", n: dels.length, color: "statusReady", icon: "check", onPress: () => openQueue("rentals") },
					{ label: "Out", n: outAll.length, color: "statusDelivered", icon: "clock", onPress: () => openQueue("returns") },
					{ label: "Overdue", n: over.length, color: "danger", icon: "alert", onPress: () => openQueue("overdue") }
				]}
			/>
			<View style={{ marginTop: 12 }}>
				<StatTiles items={[
					{ label: "Needs Action", value: tasks.length, icon: "users", color: "primary", onPress: openFirstQueue },
					{ label: "Billed", value: lakh(k[1]), icon: "wallet", badge: "₹", color: "success", onPress: can("Account") ? () => router.push("/accounts") : undefined },
					{ label: "Collected", value: lakh(k[2]), icon: "check", color: "success", onPress: can("Account") ? () => router.push("/accounts") : undefined }
				]} />
				<AppText size="xs" color="muted" style={{ marginTop: 8 }}>Billed and collected are for {rangeLabel}. Collected is payments received less refunds ({pct}% of billed).</AppText>
			</View>
			<SectionHead title="Today" right={tasks.length ? <Pressable onPress={openFirstQueue} accessibilityRole="button" hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 32 }}><AppText size="base" weight="semibold" color="link">View All</AppText><Icon name="chevron" size={14} color={colors.link} /></Pressable> : undefined} />
			{tasks.length ? (
				<Panel style={{ paddingVertical: 4 }}>
					{tasks.slice(0, 4).map((t, i, arr) => <TaskRow key={t.id} title={t.name} sub={t.sub} value={t.value} color={t.color} last={i === arr.length - 1} onPress={() => openQueue(t.tab, t.id)} />)}
				</Panel>
			) : <Panel><AppText color="muted">Nothing needs action right now.</AppText></Panel>}
			<Panel style={{ marginTop: 24 }}>
				<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
					<View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
						<Icon name="chart" size={18} color={colors.primary} />
						<AppText size="lg" weight="semibold">Money in</AppText>
					</View>
					<RangeSelect value={range} onChange={setRange} />
				</View>
				<View style={{ flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: 10, marginTop: 12 }}>
					<AppText size="hero" weight="heavy">{lakh(k[2])}</AppText>
					<AppText size="md" weight="semibold" color="muted">↑ {pct}% collected</AppText>
				</View>
				<AppText size="sm" color="muted" style={{ marginTop: 2 }}>collected of {lakh(k[1])} billed</AppText>
				<View style={{ height: 8, borderRadius: 4, backgroundColor: colors.tabIdle, overflow: "hidden", marginTop: 12 }}><View style={{ width: pct + "%", height: "100%", borderRadius: 4, backgroundColor: colors.primary }} /></View>
				<View style={{ height: 1, backgroundColor: colors.border, marginVertical: 16 }} />
				<AppText size="lg" weight="semibold" style={{ marginBottom: 12 }}>Payment collection by mode</AppText>
				<BarList rows={payRows} fmt={money} />
			</Panel>
			<SectionHead title="Stock by status" />
			<Panel><BarList rows={stockRows} fmt={String} /></Panel>
			<SectionHead title="High-use products" />
			<Panel>{highUse.length ? highUse.map((g, i, a) => <Kv key={g.id} label={g.name} value={g.rents + " rentals"} last={i === a.length - 1} />) : <AppText color="muted">No product is rented more than the average ({avgRents.toFixed(1)} rentals).</AppText>}</Panel>
			<SectionHead title="Low-use products" />
			<Panel>{lowUse.length ? lowUse.map((g, i, a) => <Kv key={g.id} label={g.name} value={g.rents + " rentals"} last={i === a.length - 1} />) : <AppText color="muted">No low-use products.</AppText>}</Panel>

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
