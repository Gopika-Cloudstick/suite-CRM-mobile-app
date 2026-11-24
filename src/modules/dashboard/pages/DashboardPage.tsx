import { useState } from "react";
import { Pressable, View } from "react-native";
import { router, type Href } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card, Hero } from "@/common/components/ui/Card";
import { Pill } from "@/common/components/ui/Badge";
import { BarList } from "@/common/components/ui/Feedback";
import { Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { Icon, type IconName } from "@/common/components/ui/Icon";
import { IconTile } from "@/common/components/ui/IconTile";
import { Kv } from "@/common/components/ui/Kv";
import { Half, Kpi, KpiGrid, ListItem, Row, Stack } from "@/common/components/ui/Rows";
import { RANGE_MULT, RangeChips } from "@/common/components/ui/RangeChips";
import { Section, LinkText } from "@/common/components/ui/Section";
import { TODAY } from "@/common/config/appConfig";
import { useBookings, useBranch, useCfg, useCustomers, useGarments, useUser } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dshort, longDate, money, plural, tfmt, titleCase } from "@/common/utils/format";
import { STATUS } from "@/common/utils/status";
import type { ColorName } from "@/common/theme/tokens";
import { useAppSelector } from "@/store/hooks";
import { BookingCard } from "@/modules/bookings/components/BookingCard";
import { altsOf, isOverdue } from "@/modules/bookings/utils/bookingMath";
import { BranchSheet } from "../components/BranchSheet";
import { CollectionArc } from "../components/CollectionArc";

interface Task {
	color: ColorName;
	icon: IconName;
	title: string;
	sub: string;
	label: string;
	href: Href;
	primary: boolean;
}

const lakh = (n: number) => (n >= 100000 ? "₹" + (n / 100000).toFixed(2) + "L" : "₹" + n.toLocaleString("en-IN"));

export default function DashboardPage() {
	const { colors } = useTheme();
	const cfg = useCfg();
	const user = useUser();
	const branch = useBranch();
	const bookings = useBookings();
	const customers = useCustomers();
	const garments = useGarments();
	const reminders = useAppSelector((s) => s.reminders.reminders);
	const [tab, setTab] = useState("overview");
	const [range, setRange] = useState("7d");
	const [sheet, setSheet] = useState(false);

	const mult = RANGE_MULT[range];
	const k = [18400 * mult, 21200 * mult, 14800 * mult, 6400 * mult];
	const pct = Math.round((k[2] / k[1]) * 100);
	const over = bookings.filter((b) => isOverdue(b, cfg));
	const out = bookings.filter((b) => b.status === "delivered");
	const dels = bookings.filter((b) => b.status === "ready_to_deliver");
	const fresh = bookings.filter((b) => b.status === "booked");
	const alts = bookings.flatMap((b) => altsOf(b));
	const pend = reminders.filter((r) => r.status === "pending");
	const counts: Record<string, number> = {};
	bookings.forEach((b) => { counts[b.status] = (counts[b.status] || 0) + 1; });
	const stock: Record<string, number> = {};
	garments.forEach((g) => { stock[g.status] = (stock[g.status] || 0) + 1; });
	const custName = (id: string) => customers.find((c) => c.id === id)?.name ?? "";

	const tasks: Task[] = [];
	dels.slice(0, 2).forEach((b, i) => tasks.push({ color: "statusReady", icon: "hanger", title: "Hand over to " + custName(b.cust), sub: `${b.ptime ? tfmt(b.ptime) + " · " : ""}${b.id} · ${plural(b.items.length, "garment")}`, label: "Hand over", href: { pathname: "/rental/[id]", params: { id: b.id } }, primary: i === 0 }));
	if (over.length) tasks.push({ color: "danger", icon: "alert", title: `${plural(over.length, "return")} ${over.length > 1 ? "are" : "is"} overdue`, sub: `Late fee ${money(cfg.lateFee)} a day`, label: "View", href: { pathname: "/rentals", params: { f: "overdue" } }, primary: false });
	fresh.slice(0, 1).forEach((b) => tasks.push({ color: "statusBooked", icon: "calendar", title: `Get ${custName(b.cust)}'s order ready`, sub: `Pickup ${dshort(b.pickup)} · ${b.id}`, label: "View", href: { pathname: "/booking/[id]", params: { id: b.id } }, primary: false }));

	const stat = (n: number, label: string, color?: ColorName) => (
		<Pressable accessibilityRole="button" onPress={() => router.push("/rentals")} style={{ flex: 1, padding: 12, alignItems: "center", gap: 2 }}>
			<AppText size="xxl" weight="heavy" style={{ color: color ? colors[color] : colors.text }}>{n}</AppText>
			<AppText size="sm" weight="semibold" color="muted" align="center">{label}</AppText>
		</Pressable>
	);

	const qa = (icon: IconName, label: string, go: () => void) => (
		<Pressable key={label} accessibilityRole="button" onPress={go} style={{ width: "48%", flexGrow: 1, minHeight: 56, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16 }}>
			<IconTile name={icon} size={32} round />
			<AppText weight="semibold">{label}</AppText>
		</Pressable>
	);

	const overview = (
		<>
			<View style={{ flexDirection: "row", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, marginBottom: 12 }}>
				{stat(dels.length, "Ready to hand over", "statusReady")}
				<View style={{ width: 1, marginVertical: 12, backgroundColor: colors.border }} />
				{stat(out.length, "Out with customers")}
				<View style={{ width: 1, marginVertical: 12, backgroundColor: colors.border }} />
				{stat(over.length, "Overdue", over.length ? "danger" : undefined)}
			</View>
			<Row gap={8}><AppText size="lg" weight="bold">Needs you today</AppText>{tasks.length ? <Pill label={String(tasks.length)} color="primary" /> : null}</Row>
			<Card style={{ marginTop: 8, paddingVertical: 0 }}>
				{tasks.length ? tasks.map((t, i) => (
					<View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingVertical: 12, borderBottomWidth: i === tasks.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
						<IconTile name={t.icon} color={t.color} tint />
						<View style={{ flex: 1 }}>
							<AppText weight="bold" numberOfLines={1}>{t.title}</AppText>
							<AppText size="sm" color="muted" numberOfLines={1}>{t.sub}</AppText>
						</View>
						<Button label={t.label} variant={t.primary ? "solid" : "ghost"} onPress={() => router.push(t.href)} />
					</View>
				)) : <Empty text="You are all caught up" />}
			</Card>
			<Hero style={{ marginTop: 24 }}>
				<AppText size="lg" weight="bold">Money in</AppText>
				<RangeChips value={range} onChange={setRange} bleed={false} />
				<CollectionArc pct={pct} collected={lakh(k[2])} billed={lakh(k[1])} />
				<Row gap={8} wrap><Pill label={pct + "% collected"} color="success" /><Pill label={"Total billing " + money(k[1])} color="statusBooked" /></Row>
				<Pressable accessibilityRole="button" onPress={() => router.push("/bookings")} style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.warning + "1f" }}>
					<AppText style={{ flex: 1 }}><AppText weight="heavy" color="warningText">{money(k[3])}</AppText> still to collect</AppText>
					<AppText size="md" weight="semibold" color="link">See who</AppText>
					<Icon name="chevron" size={16} color={colors.muted} />
				</Pressable>
				<Kv label="Total sales" value={money(k[0])} last />
			</Hero>
			<Section title="Quick actions" />
			<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
				{qa("plus", "New booking", () => router.push("/booking/new"))}
				{qa("undo", "Receive return", () => router.push("/rentals"))}
				{qa("inbox", "New enquiry", () => router.push("/enquiries"))}
				{qa("search", "Find booking", () => router.push("/bookings"))}
			</View>
			<Section title="Insights" />
			<Card style={{ marginTop: 0 }} title="Booking status"><BarList rows={Object.entries(counts).map(([s, n]) => [STATUS[s][0], n])} fmt={String} /></Card>
			<Section title="Payment collection by mode" />
			<Card style={{ marginTop: 0 }}><BarList rows={[["Cash", k[2] * 0.2], ["Card", k[2] * 0.3], ["UPI", k[2] * 0.4], ["Bank transfer", k[2] * 0.1]]} fmt={money} /></Card>
			<Section title="Stock by status" />
			<Card style={{ marginTop: 0 }}><BarList rows={Object.entries(stock).map(([s, n]) => [STATUS[s][0], n])} fmt={String} /></Card>
			<Section title="High-use products" />
			<Card style={{ marginTop: 0 }}>{garments.slice().sort((a, b) => b.rents - a.rents).slice(0, 4).map((g, i, a) => <Kv key={g.id} label={g.name} value={g.rents + " rentals"} last={i === a.length - 1} />)}</Card>
			<Section title="Low-use products" />
			<Card style={{ marginTop: 0 }}>{garments.slice().sort((a, b) => a.rents - b.rents).slice(0, 3).map((g, i, a) => <Kv key={g.id} label={g.name} value={g.rents + " rentals"} last={i === a.length - 1} />)}</Card>
		</>
	);

	const work = (
		<>
			<KpiGrid>
				<Half><Kpi label="Overdue returns" value={over.length} color="danger" onPress={() => router.push("/rentals")} /></Half>
				<Half><Kpi label="Pending deliveries" value={dels.length} onPress={() => router.push("/rentals")} /></Half>
				<Half><Kpi label="Awaiting return" value={out.length} color="warning" onPress={() => router.push("/rentals")} /></Half>
				<Half><Kpi label="Pending bookings" value={fresh.length} onPress={() => router.push("/bookings")} /></Half>
				<Half><Kpi label="New alterations" value={alts.filter((a) => a.alt!.status === "pending").length} color="warning" onPress={() => router.push("/alterations")} /></Half>
				<Half><Kpi label="Alterations in progress" value={alts.filter((a) => a.alt!.status === "in_progress").length} onPress={() => router.push("/alterations")} /></Half>
				<Half><Kpi label="Pending reminders" value={pend.length} color="success" onPress={() => router.push("/reminders")} /></Half>
			</KpiGrid>
			<Section title="Pending deliveries" right={<LinkText label="See all" onPress={() => router.push("/rentals")} />} />
			<Stack>{dels.length ? dels.map((b) => <BookingCard key={b.id} booking={b} />) : <Empty text="No bookings are waiting for pickup" />}</Stack>
			<Section title="Pending bookings" right={<LinkText label="See all" onPress={() => router.push("/bookings")} />} />
			<Stack>{fresh.length ? fresh.map((b) => <BookingCard key={b.id} booking={b} />) : <Empty text="No pending bookings" />}</Stack>
			<Section title="Pending reminders" right={<LinkText label="See all" onPress={() => router.push("/reminders")} />} />
			<Stack>{pend.map((r) => <ListItem key={r.id} title={r.to} subtitle={titleCase(r.type) + " · " + r.booking} right={<Pill label={titleCase(r.channel)} color="statusBooked" />} onPress={() => router.push("/reminders")} />)}</Stack>
		</>
	);

	return (
		<>
			<Screen title="Dashboard" root>
				<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
					<View style={{ flex: 1 }}>
						<AppText size="xxl" weight="heavy">Hi {user.split(" ")[0]}</AppText>
						<AppText color="muted">{longDate(TODAY)}</AppText>
					</View>
					<Pressable accessibilityRole="button" accessibilityLabel={`Branch ${branch.name}. Change branch`} onPress={() => setSheet(true)} style={{ minHeight: 44, justifyContent: "center" }}>
						<View style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: "row", alignItems: "center", gap: 6 }}>
							<Icon name="pin" size={16} color={colors.text} />
							<AppText size="md" weight="semibold">{branch.name}</AppText>
							<Icon name="chevron" size={16} color={colors.text} />
						</View>
					</Pressable>
				</View>
				<Segmented pill value={tab} onChange={setTab} options={[["overview", "Overview"], ["work", "Your work"]]} />
				{tab === "overview" ? overview : work}
			</Screen>
			<BranchSheet visible={sheet} onClose={() => setSheet(false)} />
		</>
	);
}
