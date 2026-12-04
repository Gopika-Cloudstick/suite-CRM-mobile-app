import { useEffect, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Segmented } from "@/common/components/ui/Chips";
import { TextField } from "@/common/components/ui/Fields";
import { KvList } from "@/common/components/ui/Kv";
import { Kpi, KpiGrid, Half } from "@/common/components/ui/Rows";
import { SwipePanel } from "@/common/components/ui/SwipePanel";
import { useGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, money, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { balOf, invTotal, paidOf, payStatus } from "@/modules/bookings/utils/bookingMath";
import { saleTotal } from "@/modules/sales/utils/saleMath";
import { customerNoteAddOnServer, customerNoteDeleteOnServer, refreshCustomerNotes } from "@/common/api/writes";
import type { Customer } from "../types/customer.types";

interface Props {
	customer: Customer;
	/** All of this customer's bookings, cancelled ones included. */
	bookings: Booking[];
	by: string;
}

// "UPI" stays "UPI"; "cash" becomes "Cash".
const payMode = (m: string) => (m === m.toUpperCase() ? m : titleCase(m));

type TabKey = "bookings" | "invoices" | "garments" | "damages" | "sales" | "payments" | "enquiries" | "notes";

// The customer's history in the tabs the website has: Bookings, Invoices, Rental history, Damage & missing, Sales,
// Payments, Enquiries and Notes. Each one is read straight from the records, so nothing here is typed in twice.
export function CustomerTabs({ customer: c, bookings, by }: Props) {
	const { colors } = useTheme();
	const garments = useGarments();
	const sales = useAppSelector((s) => s.sales.sales).filter((s) => s.cust === c.name);
	const enquiries = useAppSelector((s) => s.enquiries.enquiries).filter((e) => e.phone === c.phone);
	const [tab, setTab] = useState<TabKey>("bookings");
	const [note, setNote] = useState("");
	// The notes are in the customer's own record, so they are read when the customer is opened.
	// They are read again whenever the Notes tab is opened, so notes added elsewhere (the website) show up too.
	const onNotesTab = tab === "notes";
	useEffect(() => { void refreshCustomerNotes(c.id); }, [c.id, onNotesTab]);
	const gName = (gid: string) => garments.find((g) => g.id === gid)?.name ?? gid;
	const gCode = (gid: string) => garments.find((g) => g.id === gid)?.bc ?? "";
	const open = (id: string) => router.push({ pathname: "/booking/[id]", params: { id } });

	const invoiced = bookings.filter((b) => b.invoice);
	const rented = bookings.filter((b) => b.status !== "cancelled").flatMap((b) => b.items.filter((i) => i.status !== "removed").map((i) => ({ b, i })));
	const timesRented = (gid: string) => rented.filter((r) => r.i.gid === gid).length;
	const damages = bookings.flatMap((b) => b.damages.map((d) => ({ b, d })));
	const payments = invoiced.flatMap((b) => b.invoice!.payments.map((p) => ({ b, p }))).sort((x, y) => (x.p.date < y.p.date ? 1 : -1));
	const billed = invoiced.filter((b) => b.invoice!.status !== "cancelled").reduce((t, b) => t + invTotal(b), 0);
	const collected = invoiced.reduce((t, b) => t + paidOf(b), 0);

	const tabs: [string, string, number][] = [
		["bookings", "Bookings", bookings.length],
		["invoices", "Invoices", invoiced.length],
		["garments", "Rental history", rented.length],
		["damages", "Damage & missing", damages.length],
		["sales", "Sales", sales.length],
		["payments", "Payments", payments.length],
		["enquiries", "Enquiries", enquiries.length],
		["notes", "Notes", c.notes.length]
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
	const empty = (t: string) => <AppText key="e" color="muted">{t}</AppText>;

	const body: Record<TabKey, ReactNode[]> = {
		bookings: bookings.length
			? bookings.map((b, i) => row(b.id, i === bookings.length - 1, (
				<>
					<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
						<AppText weight="bold">{b.id}</AppText>
						<Badge status={b.status} />
					</View>
					<AppText size="sm" color="muted" numberOfLines={2}>{b.items.filter((x) => x.status !== "removed").map((x) => gName(x.gid)).join(", ") || "-"}</AppText>
					{line("Booked", dfmt(b.booked))}
					{line("Pickup", dfmt(b.pickup))}
					{line("Due back", dfmt(b.ret))}
					{line("Returned on", b.actual ? dfmt(b.actual) : "-")}
					{line("Total", money(b.invoice && b.invoice.status !== "cancelled" ? invTotal(b) : 0))}
				</>
			), () => open(b.id)))
			: [empty("No bookings yet")],
		invoices: invoiced.length
			? invoiced.map((b, i) => row(b.invoice!.no, i === invoiced.length - 1, (
				<>
					<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
						<AppText weight="bold">{b.invoice!.no}</AppText>
						<Badge status={b.invoice!.status} />
					</View>
					{line("Date", dfmt(b.invoice!.date))}
					{line("Total", money(invTotal(b)))}
					{line("Paid", money(paidOf(b)))}
					{line("Balance", money(balOf(b)))}
				</>
			), () => open(b.id)))
			: [empty("No invoices yet")],
		garments: rented.length
			? rented.map(({ b, i }, k) => row(b.id + i.gid, k === rented.length - 1, (
				<>
					<AppText weight="bold">{gName(i.gid)}</AppText>
					<AppText size="sm" color="muted">{gCode(i.gid)} · {b.id}</AppText>
					{line("Rented on", dfmt(i.deliveredAt ?? b.pickup))}
					{line("Returned on", i.returnedAt ? dfmt(i.returnedAt) : "Pending return, due " + dfmt(b.ret))}
					{line("Times rented", String(timesRented(i.gid)))}
				</>
			), () => open(b.id)))
			: [empty("No garments rented yet")],
		damages: damages.length
			? damages.map(({ b, d }, k) => row(b.id + k, k === damages.length - 1, (
				<>
					<AppText weight="bold">{gName(d.gid)} ({gCode(d.gid)})</AppText>
					<AppText size="sm" color="muted">{b.id}{b.actual ? " · reported " + dfmt(b.actual) : ""}</AppText>
					{line("Details", d.desc || "-")}
					{line("Missing accessories", d.missing || "-")}
					{line("Charges", money(d.repair + d.replace))}
				</>
			), () => open(b.id)))
			: [empty("No damage or missing accessories recorded")],
		sales: sales.length
			? sales.map((s, k) => row(s.id, k === sales.length - 1, (
				<>
					<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
						<AppText weight="bold">{s.id}</AppText>
						<Badge status={s.status} />
					</View>
					{line("Date", dfmt(s.date))}
					{line("Payment", payMode(s.mode))}
					{line("Total", money(saleTotal(s)))}
				</>
			)))
			: [empty("No product sales yet")],
		payments: [
			<View key="sum" style={{ marginBottom: 12 }}>
				<KpiGrid>
					<Half><Kpi label="Total billed" value={money(billed)} /></Half>
					<Half><Kpi label="Collected" value={money(collected)} color="success" /></Half>
					<Half><Kpi label="Outstanding" value={money(Math.max(0, billed - collected))} color={billed - collected > 0 ? "warning" : undefined} /></Half>
				</KpiGrid>
			</View>,
			<AppText key="h1" weight="bold">Payment history by invoice</AppText>,
			...(invoiced.length
				? invoiced.map((b, k) => {
					const pays = b.invoice!.payments;
					const adv = pays[0]?.amt ?? 0;
					return row("pi" + b.id, k === invoiced.length - 1, (
						<>
							<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
								<AppText weight="bold">{b.invoice!.no}</AppText>
								{payStatus(b) === "-" ? null : <Badge status={payStatus(b)} />}
							</View>
							<AppText size="sm" color="muted">{b.id}</AppText>
							{line("Total amount", money(invTotal(b)))}
							{line("Advance paid", money(adv))}
							{line("Additional payment", money(Math.max(0, paidOf(b) - adv)))}
							{line("Balance", money(balOf(b)))}
							{line("Payment date", pays.length ? dfmt(pays[pays.length - 1].date) : "-")}
						</>
					), () => open(b.id));
				})
				: [empty("No invoices yet")]),
			<AppText key="h2" weight="bold" style={{ marginTop: 14 }}>All transactions</AppText>,
			...(payments.length
				? [<KvList key="tx" rows={payments.map(({ b, p }) => [dfmt(p.date) + " · " + payMode(p.mode) + "\n" + b.invoice!.no + (p.ref ? " · " + p.ref : ""), money(p.amt)] as [string, string])} />]
				: [empty("No payments yet")])
		],
		enquiries: enquiries.length
			? enquiries.map((e, k) => row(e.id, k === enquiries.length - 1, (
				<>
					<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
						<AppText weight="bold">{e.code}</AppText>
						<Badge status={e.status} />
					</View>
					<AppText size="sm" color="muted" numberOfLines={2}>{e.subject || e.event || "-"}</AppText>
					{line("Enquiry date", dfmt(e.received))}
					{line("Required date", e.date ? dfmt(e.date) : "-")}
					{line("Handled by", e.by || "-")}
				</>
			)))
			: [empty("No enquiries recorded")],
		notes: [
			<View key="add" style={{ gap: 8, marginBottom: 8 }}>
				<TextField label="New note" multiline value={note} onChange={setNote} placeholder="Write a note about this customer..." />
				<Button label="Add note" onPress={() => { if (!note.trim()) return toast("Write the note first"); const t = note.trim(); void customerNoteAddOnServer(c.id, t).then((r) => { if (r !== undefined) setNote(""); }); }} />
			</View>,
			...(c.notes.length
				? c.notes.map((n, k) => row("n" + k, k === c.notes.length - 1, (
					<>
						<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
							<AppText size="sm" color="muted">{n[2] || "Staff"} · {dfmt(n[1])}</AppText>
							<Button label="Delete" size="sm" variant="ghost" onPress={() => { void customerNoteDeleteOnServer(c.id, k); }} />
						</View>
						<AppText>{n[0]}</AppText>
					</>
				)))
				: [empty("No notes for this customer yet.")])
		]
	};

	return (
		<>
			<Segmented solid value={tab} onChange={(k) => setTab(k as TabKey)} options={tabs} />
			<SwipePanel keys={tabs.map((t) => t[0])} value={tab} onChange={(k) => setTab(k as TabKey)}>{body[tab]}</SwipePanel>
		</>
	);
}
