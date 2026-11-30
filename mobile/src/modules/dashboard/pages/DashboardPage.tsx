import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Card } from "@/common/components/ui/Card";
import { Banner, BarList } from "@/common/components/ui/Feedback";
import { Kv } from "@/common/components/ui/Kv";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { RangeSelect } from "@/common/components/ui/RangeChips";
import { Funnel, Label, StatStrip, TaskRow } from "@/common/components/ui/Pipeline";
import { useBookings, useCan, useCustomers, useInScope, useScopedGarments } from "@/common/hooks/useLookups";
import { inRange as inRangeOf } from "@/common/utils/range";
import { PAY_MODES } from "@/common/config/appConfig";
import { useAppSelector } from "@/store/hooks";
import { openTab } from "@/common/utils/openTab";
import { setRentalsQuery } from "@/modules/rentals/utils/rentalsUi";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dshort, money } from "@/common/utils/format";
import { STATUS } from "@/common/utils/status";
import type { ColorName } from "@/common/theme/tokens";
import { isDueToday, isOverdue as transferOverdue } from "@/modules/transfers/utils/transferUi";
import { balOf, invTotal } from "@/modules/bookings/utils/bookingMath";
import { useRentalQueues } from "@/modules/rentals/hooks/useRentalQueues";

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
	const live = bookings.filter((b) => b.status !== "cancelled" && b.invoice && b.invoice.status !== "cancelled");
	const billed = live.filter((b) => inRange(b.invoice!.date)).reduce((s, b) => s + invTotal(b), 0);
	const saleRows = sales.filter((x) => x.status === "completed" && inBranch(x.branch) && inRange(x.date));
	const saleTotal = saleRows.reduce((s, x) => s + (x.total ?? x.items.reduce((t, i) => t + i[1] * i[2], 0)), 0);
	const byMode: Record<string, number> = {};
	const addMode = (mode: string, amt: number) => { const key = PAY_MODES.find(([k, l]) => k === mode || l.toLowerCase() === mode.toLowerCase())?.[0] ?? mode; byMode[key] = (byMode[key] ?? 0) + amt; };
	bookings.forEach((b) => (b.invoice?.payments ?? []).filter((x) => inRange(x.date)).forEach((x) => addMode(x.mode, x.amt)));
	saleRows.forEach((x) => (x.payments ?? []).forEach((x2) => addMode(x2.mode, x2.amt)));
	const collected = Object.values(byMode).reduce((s, n) => s + n, 0);
	const toCollect = live.reduce((s, b) => s + balOf(b), 0);
	const k = [billed + saleTotal, billed, collected, toCollect];
	const pct = k[1] > 0 ? Math.min(100, Math.round((k[2] / k[1]) * 100)) : 0;
	const over = queues.overdue;
	const out = queues.return;
	const dels = queues.deliver;
	const fresh = bookings.filter((b) => b.status === "booked");
	const stock: Record<string, number> = {};
	garments.forEach((g) => { stock[g.status] = (stock[g.status] || 0) + 1; });

	// Drill-down from a card: clear the search / filters left over from an earlier visit so the page lists exactly the records the card counted.
	const openQueue = (tab: "rentals" | "returns" | "overdue") => { setRentalsQuery(""); openTab(tab); };

	const customers = useCustomers();
	const nameOf = (id: string) => customers.find((c) => c.id === id)?.name ?? id;
	const tasks = [
		...over.map((b) => ({ id: b.id, name: nameOf(b.cust), sub: b.id + " · return overdue", value: "Late", color: "danger" as ColorName })),
		...dels.map((b) => ({ id: b.id, name: nameOf(b.cust), sub: b.id + " · hand over", value: dshort(b.pickup), color: "statusReady" as ColorName })),
		...out.map((b) => ({ id: b.id, name: nameOf(b.cust), sub: b.id + " · collect return", value: dshort(b.ret), color: "statusDelivered" as ColorName }))
	];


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
				onPress={() => openQueue("rentals")}
				stages={[
					{ label: "Booked", n: fresh.length, color: "statusBooked" },
					{ label: "Ready", n: dels.length, color: "statusReady" },
					{ label: "Out", n: out.length, color: "statusDelivered" },
					{ label: "Overdue", n: over.length, color: "danger" }
				]}
			/>
			<View style={{ marginTop: 16 }}>
				<StatStrip items={[
					{ label: "Needs action", value: tasks.length, onPress: () => openQueue("rentals") },
					{ label: "Billed", value: lakh(k[1]) },
					{ label: "Collected", value: lakh(k[2]), color: "success" }
				]} />
			</View>
			<Label title="Today" right={tasks.length} />
			{tasks.slice(0, 4).map((t, i, arr) => <TaskRow key={t.id} title={t.name} sub={t.sub} value={t.value} color={t.color} last={i === arr.length - 1} onPress={() => router.push({ pathname: "/rental/[id]", params: { id: t.id } })} />)}
			{tasks.length ? <Pressable onPress={() => openQueue("rentals")} accessibilityRole="button" style={{ minHeight: 44, justifyContent: "center" }}><AppText size="md" weight="semibold" color="link">View all</AppText></Pressable> : <AppText color="muted" style={{ paddingVertical: 12 }}>Nothing needs action right now.</AppText>}
			<Label title="Money in" right={<RangeSelect value={range} onChange={setRange} />} />
			<View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
				<AppText size="display" weight="semibold">{lakh(k[2])}</AppText>
				<AppText size="md" color="muted">collected of {lakh(k[1])} billed</AppText>
			</View>
			<View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: "hidden", marginTop: 10 }}><View style={{ width: pct + "%", height: "100%", backgroundColor: colors.success }} /></View>
			<AppText size="sm" color="muted" style={{ marginTop: 6 }}>{pct}% collected</AppText>
			<Label title="Payment collection by mode" />
			<Card style={{ marginTop: 0 }}><BarList rows={PAY_MODES.map(([key, label]) => [label, byMode[key] ?? 0] as [string, number])} fmt={money} /></Card>
			<Label title="Stock by status" />
			<Card style={{ marginTop: 0 }}><BarList rows={Object.entries(stock).map(([s, n]) => [STATUS[s][0], n])} fmt={String} /></Card>
			<Label title="High-use products" />
			<Card style={{ marginTop: 0 }}>{garments.slice().sort((a, b) => b.rents - a.rents).slice(0, 4).map((g, i, a) => <Kv key={g.id} label={g.name} value={g.rents + " rentals"} last={i === a.length - 1} />)}</Card>
			<Label title="Low-use products" />
			<Card style={{ marginTop: 0 }}>{garments.slice().sort((a, b) => a.rents - b.rents).slice(0, 3).map((g, i, a) => <Kv key={g.id} label={g.name} value={g.rents + " rentals"} last={i === a.length - 1} />)}</Card>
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
