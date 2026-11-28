import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Button } from "@/common/components/ui/Button";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Screen } from "@/common/components/layout/Screen";
import { Card } from "@/common/components/ui/Card";
import { Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { DateField } from "@/common/components/ui/Fields";
import { KvList } from "@/common/components/ui/Kv";
import { Half, Kpi, KpiGrid } from "@/common/components/ui/Rows";
import { Section } from "@/common/components/ui/Section";
import { SwipePanel } from "@/common/components/ui/SwipePanel";
import { TODAY } from "@/common/config/appConfig";
import { useBookings, useCan, useCustomers, useGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, money } from "@/common/utils/format";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { balOf, invTotal } from "@/modules/bookings/utils/bookingMath";
import { CredentialsSheet, type Credentials } from "../components/CredentialsSheet";
import { ResetPasswordSheet } from "../components/ResetPasswordSheet";
import { StaffFormSheet } from "../components/StaffFormSheet";
import { setStaffActive } from "../store/staffSlice";
import { staffActivity } from "../utils/staffActivity";
import { staffTypeOf, typeLabel } from "../utils/staffTypes";

type Tab = "bookings" | "invoices" | "discounts" | "alterations";

export default function StaffDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { colors } = useTheme();
	const s = useAppSelector((st) => st.staff.staff.find((x) => x.id === id));
	const branches = useAppSelector((st) => st.branches.branches);
	const bookings = useBookings();
	const customers = useCustomers();
	const garments = useGarments();
	const requests = useAppSelector((st) => st.discounts.requests);
	const dispatch = useAppDispatch();
	const can = useCan();
	const myId = useAppSelector((st) => st.settings.userId);
	const [tab, setTab] = useState<Tab>("bookings");
	// Like the website, the figures start on the current month.
	const [from, setFrom] = useState(TODAY.slice(0, 8) + "01");
	const [to, setTo] = useState(TODAY);
	const [sheet, setSheet] = useState<"" | "edit" | "password" | "status">("");
	const [creds, setCreds] = useState<Credentials | null>(null);
	if (!s) return <Screen title="Staff"><Empty text="Staff member not found" /></Screen>;
	const change = can("Staff", "change");
	const a = staffActivity(s.name, bookings, requests, from, to);
	const sum = a.summary;
	const isMe = s.id === myId;
	const locked = s.role === "Super Admin";
	const close = () => setSheet("");
	const cName = (cid: string) => customers.find((c) => c.id === cid)?.name ?? "";
	const gName = (gid: string) => garments.find((g) => g.id === gid)?.name ?? "";
	const gCode = (gid: string) => garments.find((g) => g.id === gid)?.bc ?? "";
	const toggle = () => {
		dispatch(setStaffActive({ id: s.id, active: !s.active }));
		close();
		toast(s.active ? "Staff deactivated" : "Staff activated");
	};

	const tabs: [string, string, number][] = [
		["bookings", "Bookings", a.rows.length],
		["invoices", "Billing", a.bills.length],
		["discounts", "Discounts", a.discounts.length],
		["alterations", "Alterations", new Set(a.alts.map((x) => x.b.id + x.it.gid)).size]
	];

	const row = (key: string | number, last: boolean, children: ReactNode, onPress?: () => void) => {
		const body = <View style={{ paddingVertical: 11, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border, gap: 2 }}>{children}</View>;
		return onPress ? <Pressable key={key} onPress={onPress} accessibilityRole="button">{body}</Pressable> : <View key={key}>{body}</View>;
	};
	const line = (l: string, r: ReactNode) => (
		<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
			<AppText size="sm" color="muted" style={{ flexShrink: 1 }}>{l}</AppText>
			{typeof r === "string" ? <AppText size="sm" weight="semibold">{r}</AppText> : r}
		</View>
	);
	const head = (l: string, r: ReactNode) => (
		<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
			<AppText weight="bold" style={{ flex: 1 }}>{l}</AppText>
			{r}
		</View>
	);
	const empty = (t: string) => <AppText key="e" color="muted">{t}</AppText>;
	const open = (bid: string) => router.push({ pathname: "/booking/[id]", params: { id: bid } });

	const body: Record<Tab, ReactNode[]> = {
		bookings: a.rows.length
			? a.rows.map(({ b, role }, i) => row(b.id, i === a.rows.length - 1, (
				<>
					{head(b.id, <Badge status={b.status} />)}
					<AppText size="sm" color="muted">{cName(b.cust)}</AppText>
					{line("Date", dfmt(b.booked))}
					{line("Role", role)}
					{line("Bulk", b.bulk ? "Yes" : "No")}
					{line("Total", money(b.invoice && b.invoice.status !== "cancelled" ? invTotal(b) : 0))}
				</>
			), () => open(b.id)))
			: [empty("No bookings in this period")],
		invoices: a.bills.length
			? a.bills.map(({ b, inv }, i) => row(inv.no, i === a.bills.length - 1, (
				<>
					{head(inv.no, <Badge status={inv.status} />)}
					{line("Billing date", dfmt(inv.date))}
					{line("Total", money(invTotal(b)))}
					{line("Balance", money(balOf(b)))}
				</>
			), () => router.push({ pathname: "/invoice/[id]", params: { id: b.id } })))
			: [empty("No bills in this period")],
		discounts: a.discounts.length
			? a.discounts.map((d, i) => row(d.id, i === a.discounts.length - 1, (
				<>
					{head(d.invoice, <Badge status={d.status} />)}
					{line("Percent", d.pct + "%")}
					{line("Amount", money(d.amount))}
					<AppText size="sm" color="muted">{d.reason || "-"}</AppText>
				</>
			)))
			: [empty("No discounts in this period")],
		alterations: a.alts.length
			? a.alts.map((x, i) => row(x.b.id + x.it.gid + x.i, i === a.alts.length - 1, (
				<>
					{head(x.b.id, <Badge status={x.alt.status} />)}
					<AppText size="sm" color="muted">{gName(x.it.gid)} ({gCode(x.it.gid)})</AppText>
					{line("Area", x.alt.loc)}
					{line("Expected", x.alt.due ? dfmt(x.alt.due) : "-")}
				</>
			), () => router.push({ pathname: "/alteration/[id]", params: { id: x.b.id + ":" + x.it.gid } })))
			: [empty("No alterations in this period")]
	};

	return (
		<>
			<Screen title={s.name} right={change && !locked ? <HeaderAction icon="edit" label="Edit" onPress={() => setSheet("edit")} /> : undefined}>
				<AppText color="muted">{typeLabel(staffTypeOf(s))} - {s.role}</AppText>

				<Section title="Activity" first />
				<View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
					<View style={{ flex: 1 }}><DateField label="From" value={from} max={to} onChange={setFrom} /></View>
					<View style={{ flex: 1 }}><DateField label="To" value={to} min={from} onChange={setTo} /></View>
				</View>
				<KpiGrid>
					<Half><Kpi label="Bookings handled" value={sum.handled} hint={`${sum.assigned} assigned to this staff`} /></Half>
					<Half><Kpi label="Bulk bookings" value={sum.bulk} /></Half>
					<Half><Kpi label="Bills" value={sum.bills} hint={money(sum.billsValue)} /></Half>
					<Half><Kpi label="Discounts given" value={sum.discountsCount} hint={money(sum.discountsGiven)} /></Half>
					<Half><Kpi label="Alterations done" value={sum.altsDone} hint={`${sum.altsAssigned} assigned, ${sum.altsOpen} open`} /></Half>
				</KpiGrid>

				<Section title="Details" />
				<Card style={{ marginTop: 0 }}>
					<KvList rows={[
						["Staff ID", s.code],
						["Email", s.email],
						["Contact", s.phone || "-"],
						["Role", typeLabel(staffTypeOf(s))],
						["Permission role", s.role],
						["Branch", branches.find((b) => b.id === s.branch)?.name ?? "All"],
						["Max discount", s.maxDiscount + "%"],
						["Bulk bookings", s.autoAssign === false ? "Not assigned automatically" : "Assigned automatically"],
						["Joined", dfmt(s.joined)],
						["Status", s.active ? "Active" : "Inactive"]
					]} />
				</Card>

				{change && !locked ? (
					<View style={{ marginTop: 12, gap: 12 }}>
						<Button label="Change password" icon="shield" variant="ghost" block onPress={() => setSheet("password")} />
						{isMe ? null : <Button label={s.active ? "Deactivate" : "Activate"} variant={s.active ? "danger" : "solid"} block onPress={() => (s.active ? setSheet("status") : toggle())} />}
					</View>
				) : null}

				<Card>
					<Segmented solid value={tab} onChange={(k) => setTab(k as Tab)} options={tabs} />
					<SwipePanel keys={tabs.map((t) => t[0])} value={tab} onChange={(k) => setTab(k as Tab)}>{body[tab]}</SwipePanel>
				</Card>
			</Screen>
			<StaffFormSheet visible={sheet === "edit"} staff={s} onClose={close} onCreated={setCreds} />
			<ResetPasswordSheet staff={sheet === "password" ? s : null} onClose={close} onGenerated={setCreds} />
			<ConfirmSheet visible={sheet === "status"} title="Deactivate staff" text={`${s.name} will no longer be able to sign in. You can activate them again later.`} label="Deactivate" onClose={close} onConfirm={toggle} />
			<CredentialsSheet credentials={creds} onClose={() => setCreds(null)} />
		</>
	);
}
