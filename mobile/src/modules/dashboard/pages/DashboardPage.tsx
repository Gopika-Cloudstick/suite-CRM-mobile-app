import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { AlertList, BarList } from "@/common/components/ui/Feedback";
import { Kv } from "@/common/components/ui/Kv";
import { GradientFill } from "@/common/components/ui/Gradient";
import { Icon } from "@/common/components/ui/Icon";
import { DateField, SelectField } from "@/common/components/ui/Fields";
import { Funnel, Panel, SectionHead, StatTiles, TaskRow } from "@/common/components/ui/Pipeline";
import { useBookings, useCan, useCustomers, useInScope, useScope, useScopedGarments } from "@/common/hooks/useLookups";
import { PAY_MODES, TODAY } from "@/common/config/appConfig";
import { accountSummary } from "@/modules/accounts/utils/accounts";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { defaultFilters, setFilters } from "@/modules/bookings/store/bookingSlice";
import { payStatus } from "@/modules/bookings/utils/bookingMath";
import { openTab } from "@/common/utils/openTab";
import { setRentalQueue, setRentalsQuery } from "@/modules/rentals/utils/rentalsUi";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dshort, money } from "@/common/utils/format";
import { statusOf } from "@/common/utils/status";
import type { ColorName } from "@/common/theme/tokens";
import { isDueToday, isOverdue as transferOverdue } from "@/modules/transfers/utils/transferUi";
import { useRentalQueues } from "@/modules/rentals/hooks/useRentalQueues";
import { useBranchDashboardStats, useDashboardStats, type DashboardStats } from "../hooks/useDashboardStats";
import { billingTotals } from "../utils/billingTotals";
import RoleDashboard from "../components/RoleDashboard";
import MyPerformanceSection, { useShowsMyPerformance } from "../components/MyPerformanceSection";
import Greeting from "../components/Greeting";

const lakh = (n: number) => (n >= 100000 ? "₹" + (n / 100000).toFixed(2) + "L" : "₹" + Math.round(n).toLocaleString("en-IN"));

function AdminDashboard() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const bookings = useBookings();
	const garments = useScopedGarments();
	// The website's dashboard opens on the month so far (the 1st of this month to today); so does this one, so both show the same figures.
	const [from, setFrom] = useState(TODAY.slice(0, 8) + "01");
	const [to, setTo] = useState(TODAY);
	// Same lists the Delivery & Return tabs show, so a card number always matches the tab it opens.
	const queues = useRentalQueues();

	// Money in: worked out from the bookings and sales in view, for the chosen From Date to To Date.
	const inBranch = useInScope();
	const can = useCan();
	const allTransfers = useAppSelector((s) => s.transfers.transfers);
	const branchList = useAppSelector((s) => s.branches.branches);
	const sales = useAppSelector((s) => s.sales.sales);
	// Money received by mode, less refunds, from the bookings and sales in view: only the fallback for "Payment collection by mode"
	// when the server cannot be reached. Security deposits are held money, not takings, so they are left out here.
	const summary = useMemo(
		() => accountSummary(bookings.map((b) => ({ ...b, deposit: null })), sales.filter((x) => inBranch(x.branch)), [], { from, to, branch: "" }),
		[bookings, sales, inBranch, from, to]
	);
	// The website's own figures (same server call, date range and branch), so both apps always agree.
	const server = useDashboardStats(from, to, bookings, sales, garments);

	// Money in card's own Branch filter. Only offered when working across all branches; it narrows this card alone
	// (the Collected tile, stock and product lists keep showing every branch in view). "" = all branches in view.
	const scope = useScope();
	const [moneyBranch, setMoneyBranch] = useState("");
	const branchesInView = branchList.filter((b) => inBranch(b.id));
	const cardBranch = scope.all && branchesInView.some((b) => b.id === moneyBranch) ? moneyBranch : "";
	// The card's figures: that branch's own server figures when one is picked, else the page-wide ones.
	const branchServer = useBranchDashboardStats(cardBranch, from, to, bookings, sales, garments);
	const cardServer: DashboardStats | null = cardBranch ? branchServer : server;

	// Fallback only, for when the server cannot be reached: the same figures worked out on the phone for the card's branch(es),
	// with the website's rules. Security deposits are held money, not takings, so they are left out.
	const inCard = (branch: string) => (cardBranch ? branch === cardBranch : inBranch(branch));
	const cardBookings = useMemo(() => (cardBranch ? bookings.filter((b) => b.branch === cardBranch) : bookings), [cardBranch, bookings]);
	const cardSummary = useMemo(
		() => (cardBranch ? accountSummary(cardBookings.map((b) => ({ ...b, deposit: null })), sales.filter((x) => x.branch === cardBranch), [], { from, to, branch: cardBranch }) : summary),
		[cardBranch, cardBookings, summary, sales, from, to]
	);
	const cardByMode: Record<string, number> = {};
	cardSummary.byMode.forEach((m) => { cardByMode[m.mode] = m.net; });
	const localBilling = useMemo(() => billingTotals(cardBookings, from, to), [cardBookings, from, to]);
	const localSales = sales.filter((x) => x.status === "completed" && inCard(x.branch) && x.date >= from && x.date <= to).reduce((s, x) => s + (x.total ?? x.items.reduce((t, i) => t + i[1] * i[2], 0)), 0);

	// Payment collection by mode, and the website's four top figures (Total sales, Total billing, Payment collected, Outstanding balance).
	const modeRows = (stats: DashboardStats | null, fallback: Record<string, number>): [string, number][] =>
		stats ? stats.payments.map(([m, a]) => [PAY_MODES.find(([key, l]) => key === m || l.toLowerCase() === m.toLowerCase())?.[1] ?? statusOf(m)[0], a]) : PAY_MODES.map(([key, label]) => [label, fallback[key] ?? 0]);
	const payRows = modeRows(cardServer, cardByMode);
	const totals = cardServer?.totals ?? { totalSales: localSales, ...localBilling };
	// Money in is every rupee received in the range, rental payments and product sales alike: the total of "Payment collection by mode"
	// below it, so the big figure always equals the sum of its bars. Billed is what was charged: rental invoices plus product sales.
	const collected = payRows.reduce((s, [, a]) => s + a, 0);
	const billed = totals.totalBilling + totals.totalSales;
	const pct = billed > 0 ? Math.max(0, Math.min(100, Math.round((collected / billed) * 100))) : 0;
	// The Collected tile at the top always covers every branch in view, whatever the card's filter.
	const pageByMode: Record<string, number> = {};
	summary.byMode.forEach((m) => { pageByMode[m.mode] = m.net; });
	const pageCollected = modeRows(server, pageByMode).reduce((s, [, a]) => s + a, 0);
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
	// The lists above are only the fallback: the website's own High-use / Low-use lists come from the server (product_usage),
	// shown 10 at a time with the branch named when the lists span more than one branch, as the website does.
	const usageBranches = !!server?.usage && new Set([...server.usage.high, ...server.usage.low].map((g) => g.branch)).size > 1;

	// A manager (any role with Reports other than Super Admin / Admin) also gets their own "My performance" below the business figures,
	// the same section the role dashboard shows. Super Admin and Admin keep the business dashboard unchanged.
	const myRole = useAppSelector((s) => s.staff.staff.find((x) => x.id === s.settings.userId)?.role);
	const performanceModules = useShowsMyPerformance();
	const showMine = !!myRole && myRole !== "Super Admin" && myRole !== "Admin" && performanceModules;

	// Drill-down from a card: clear the search / filters left over from an earlier visit so the page lists exactly the records the card counted.
	const openQueue = (tab: "rentals" | "returns" | "overdue", search = "") => { setRentalsQuery(search); setRentalQueue(tab === "rentals" ? "deliver" : tab === "returns" ? "return" : "overdue"); openTab("rentals"); };
	const rangeLabel = dshort(from) + " to " + dshort(to);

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

	// Opens Bookings with exactly one status (and optional payment) filter; any filters left from an earlier visit are cleared first so the list matches the card's number.
	const openBookings = (status: string, pay = "") => {
		dispatch(setFilters({ ...defaultFilters, pay }));
		openTab("bookings", { status, k: String(Date.now()) });
	};
	// Active = booked + ready to hand over + out with customers (late included): the Pipeline total.
	const activeCount = fresh.length + dels.length + outAll.length;
	// Unpaid = active bookings with an invoice but no payment received yet. Different from Ready, which is about where the garments are.
	const unpaid = bookings.filter((b) => ["booked", "ready_to_deliver", "delivered"].includes(b.status) && payStatus(b) === "pending");


	// Garments on loan to another branch that are due back today or are late (the website shows the same alert).
	const idOfBranch = (name: string) => branchList.find((b) => b.name === name)?.id;
	const loansDue = can("Stock transfer") ? allTransfers.filter((t) => t.kind === "garment" && (transferOverdue(t) || isDueToday(t)) && (inBranch(idOfBranch(t.from)) || inBranch(idOfBranch(t.to)))) : [];

	const overview = (
		<>
			<Greeting />
			{loansDue.length ? (
				<View style={{ marginBottom: 12 }}>
					<AlertList title="Garment Transfers to Return" subtitle="tap to view" items={loansDue.map((t) => ({ title: t.name, code: t.code, onPress: () => router.push({ pathname: "/transfers", params: { open: t.id } }), route: `${t.from} → ${t.to}`, late: !isDueToday(t), tag: isDueToday(t) ? "Due today" : "Overdue " + dshort(t.expected) }))} />
				</View>
			) : null}
			<Funnel
				total={activeCount + " active"}
				onTotal={() => openBookings("active")}
				stages={[
					// Booked has no queue page: it opens Bookings with the Booked status filter (k re-applies it on every tap).
					{ label: "Booked", n: fresh.length, color: "statusBooked", icon: "calendar", onPress: () => openBookings("booked") },
					{ label: "Ready", n: dels.length, color: "statusReady", icon: "check", onPress: () => openQueue("rentals") },
					{ label: "Out", n: outAll.length, color: "statusDelivered", icon: "clock", onPress: () => openQueue("returns") },
					{ label: "Overdue", n: over.length, color: "danger", icon: "alert", onPress: () => openQueue("overdue") }
				]}
			/>
			<View style={{ marginTop: 12 }}>
				<StatTiles items={[
					{ label: "Unpaid", value: unpaid.length, icon: "clock", color: "primary", onPress: () => openBookings("active", "pending") },
					{ label: "Collected", value: lakh(pageCollected), icon: "wallet", badge: "₹", color: "primary", onPress: can("Invoice") ? () => router.push("/invoices") : undefined }
				]} />
				<AppText size="xs" color="muted" style={{ marginTop: 8 }}>Unpaid is active bookings with no payment received yet. Collected is all money received {rangeLabel} (rentals and product sales), the total of Payment collection by mode.</AppText>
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
						<View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" }}><Icon name="chart" size={18} color={colors.primary} /></View>
						<AppText size="lg" weight="semibold">Money in</AppText>
					</View>
					</View>
					<View style={{ flexDirection: "row", gap: 12, marginTop: 12 }}>
						<View style={{ flex: 1 }}><DateField req label="From Date" value={from} max={to} onChange={(v) => { setFrom(v); if (v > to) setTo(v); }} /></View>
						<View style={{ flex: 1 }}><DateField req label="To Date" value={to} min={from} max={TODAY} onChange={(v) => { setTo(v); if (v < from) setFrom(v); }} /></View>
					</View>
					{scope.all && branchesInView.length ? (
						<View style={{ marginTop: 12 }}>
							<SelectField label="Branch" value={cardBranch} onChange={setMoneyBranch} placeholder="All branches" options={[["", "All branches"], ...branchesInView.map((b) => [b.id, b.name] as [string, string])]} />
						</View>
					) : null}
				<View style={{ flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: 10, marginTop: 12 }}>
					<AppText size="hero" weight="heavy">{lakh(collected)}</AppText>
					<AppText size="md" weight="semibold" color="muted">↑ {pct}% collected</AppText>
				</View>
				<AppText size="sm" color="muted" style={{ marginTop: 2 }}>collected of {lakh(billed)} billed</AppText>
				<View style={{ height: 8, borderRadius: 4, backgroundColor: colors.tabIdle, overflow: "hidden", marginTop: 12 }}><View style={{ width: pct + "%", height: "100%", borderRadius: 4, backgroundColor: colors.primary }}><GradientFill horizontal colors={[colors.primary, colors.shade2]} radius={4} /></View></View>
				<View style={{ gap: 10, marginTop: 16 }}>
					<StatTiles items={[
						{ label: "Total sales", value: lakh(totals.totalSales), icon: "bag", color: "primary" },
						{ label: "Total billing", value: lakh(totals.totalBilling), icon: "receipt", color: "primary" }
					]} />
					<StatTiles items={[
						{ label: "Payment collected", value: lakh(totals.paymentCollected), icon: "wallet", color: "primary" },
						{ label: "Outstanding", value: lakh(totals.outstandingBalance), icon: "clock", color: "primary" }
					]} />
				</View>
				<AppText size="xs" color="muted" style={{ marginTop: 8 }}>As on the website: Total sales is completed product sales; Total billing is rental invoices (cancelled and replaced ones left out); Payment collected is the paid part of those invoices; Outstanding is what is still unpaid on them.</AppText>
				<View style={{ height: 1, backgroundColor: colors.border, marginVertical: 16 }} />
				<AppText size="lg" weight="semibold" style={{ marginBottom: 12 }}>Payment collection by mode</AppText>
				<BarList rows={payRows} fmt={money} />
			</Panel>
			<SectionHead title="Stock by status" />
			<Panel><BarList rows={stockRows} fmt={String} /></Panel>
			<SectionHead title="High-use products" />
			<Panel>{server?.usage
				? (server.usage.high.length ? server.usage.high.slice(0, 10).map((g, i, a) => <Kv key={g.key} label={g.name + (usageBranches ? " · " + g.branch : "")} value={g.rentals + " rentals"} last={i === a.length - 1} />) : <AppText color="muted">No products</AppText>)
				: (highUse.length ? highUse.map((g, i, a) => <Kv key={g.id} label={g.name} value={g.rents + " rentals"} last={i === a.length - 1} />) : <AppText color="muted">No product is rented more than the average ({avgRents.toFixed(1)} rentals).</AppText>)}</Panel>
			<SectionHead title="Low-use products" />
			<Panel>{server?.usage
				? (server.usage.low.length ? server.usage.low.slice(0, 10).map((g, i, a) => <Kv key={g.key} label={g.name + (usageBranches ? " · " + g.branch : "")} value={g.rentals + " rentals"} last={i === a.length - 1} />) : <AppText color="muted">No products</AppText>)
				: (lowUse.length ? lowUse.map((g, i, a) => <Kv key={g.id} label={g.name} value={g.rents + " rentals"} last={i === a.length - 1} />) : <AppText color="muted">No low-use products.</AppText>)}</Panel>

		</>
	);

	return (
		<>
			<Screen title="Dashboard" root>
				{overview}
				{showMine ? <MyPerformanceSection /> : null}
			</Screen>
		</>
	);
}

// Same rule as the website home page: a role that may view Reports gets the business dashboard; every other role gets the
// cards and lists for the modules it was granted (My performance, Your work), never the admin figures.
export default function DashboardPage() {
	const can = useCan();
	return can("Report") ? <AdminDashboard /> : <RoleDashboard />;
}
