import { useMemo, useState } from "react";
import { router } from "expo-router";

import { Badge } from "@/common/components/ui/Badge";
import { AppText } from "@/common/components/ui/AppText";
import { Segmented } from "@/common/components/ui/Chips";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { Half, Kpi, KpiGrid, ListItem, Stack } from "@/common/components/ui/Rows";
import { LinkText } from "@/common/components/ui/Section";
import { useCan, useCfg } from "@/common/hooks/useLookups";
import { dfmt, money, plural, titleCase } from "@/common/utils/format";
import { useAppSelector } from "@/store/hooks";
import { balOf, invTotal, isOverdue, paidOf } from "@/modules/bookings/utils/bookingMath";
import { saleTotal } from "@/modules/sales/utils/saleMath";

type Tab = "staff" | "inventory" | "bookings" | "billing" | "sales";
const RECENT = 5;

// The branch's own figures and its latest records, as on the website's branch page: staff, stock, bookings, billing and
// sales, each tab only for people whose role may see it.
export function BranchRecords({ branchId }: { branchId: string }) {
	const cfg = useCfg();
	const can = useCan();
	const staff = useAppSelector((s) => s.staff.staff);
	const garments = useAppSelector((s) => s.inventory.garments);
	const allBookings = useAppSelector((s) => s.bookings.bookings);
	const allSales = useAppSelector((s) => s.sales.sales);
	const customers = useAppSelector((s) => s.customers.customers);
	const [tab, setTab] = useState<Tab | "">("");

	const d = useMemo(() => {
		const st = staff.filter((x) => x.branch === branchId);
		const gs = garments.filter((x) => x.branch === branchId);
		const bk = allBookings.filter((x) => x.branch === branchId);
		const inv = bk.filter((b) => b.invoice && b.invoice.status !== "cancelled");
		const sl = allSales.filter((x) => x.branch === branchId && x.status === "completed");
		const byStatus = new Map<string, number>();
		gs.forEach((g) => byStatus.set(g.status, (byStatus.get(g.status) ?? 0) + 1));
		const open = bk.filter((b) => ["booked", "ready_to_deliver", "delivered"].includes(b.status));
		return {
			st, gs, bk, inv, sl,
			status: [...byStatus].map(([k, n]) => `${n} ${titleCase(k).toLowerCase()}`).join(", "),
			open: open.length,
			overdue: open.filter((b) => isOverdue(b, cfg)).length,
			billed: inv.reduce((t, b) => t + invTotal(b), 0),
			collected: inv.reduce((t, b) => t + paidOf(b), 0),
			balance: inv.reduce((t, b) => t + balOf(b), 0),
			sales: sl.reduce((t, s) => t + saleTotal(s), 0)
		};
	}, [staff, garments, allBookings, allSales, branchId, cfg]);

	const tabs: { key: Tab; label: string; count: number; show: boolean; link: "/staff" | "/inventory" | "/bookings" | "/invoices" | "/sales" }[] = [
		{ key: "staff", label: "Staff", count: d.st.length, show: can("Staff"), link: "/staff" },
		{ key: "inventory", label: "Inventory", count: d.gs.length, show: can("Inventory"), link: "/inventory" },
		{ key: "bookings", label: "Bookings", count: d.bk.length, show: can("Booking"), link: "/bookings" },
		{ key: "billing", label: "Billing", count: d.inv.length, show: can("Invoice"), link: "/invoices" },
		{ key: "sales", label: "Sales", count: d.sl.length, show: can("Sales"), link: "/sales" }
	];
	const shown = tabs.filter((t) => t.show);
	if (!shown.length) return null;
	const cur = shown.find((t) => t.key === tab) ?? shown[0];
	const nameOf = (id: string) => customers.find((c) => c.id === id)?.name ?? "";

	const rows = {
		staff: d.st.slice(0, RECENT).map((x) => <ListItem key={x.id} avatar={x.name} title={x.name} subtitle={`${x.role} · ${x.phone || "-"}`} right={<Badge status={x.active ? "active" : "closed"} label={x.active ? "Active" : "Inactive"} />} onPress={() => router.push({ pathname: "/staff/[id]", params: { id: x.id } })} />),
		inventory: d.gs.slice(0, RECENT).map((g) => <ListItem key={g.id} title={g.name} subtitle={`${g.bc} · ${g.cat || "-"}`} right={<><Badge status={g.status} /><AppText size="sm" weight="bold">{money(g.rent)}</AppText></>} onPress={() => router.push({ pathname: "/garment/[id]", params: { id: g.id } })} />),
		bookings: d.bk.slice(0, RECENT).map((b) => <ListItem key={b.id} title={`${b.id} · ${nameOf(b.cust)}`} subtitle={`Pickup ${dfmt(b.pickup)} · Return ${dfmt(b.ret)}`} right={<><Badge status={b.status} /><AppText size="sm" weight="bold">{money(b.invoice ? invTotal(b) : 0)}</AppText></>} onPress={() => router.push({ pathname: "/booking/[id]", params: { id: b.id } })} />),
		billing: d.inv.slice(0, RECENT).map((b) => <ListItem key={b.id} title={`${b.invoice!.no} · ${nameOf(b.cust)}`} subtitle={dfmt(b.invoice!.date)} right={<><Badge status={b.invoice!.status} /><AppText size="sm" weight="bold">{money(invTotal(b))}</AppText>{balOf(b) ? <AppText size="sm" color="danger">Bal {money(balOf(b))}</AppText> : null}</>} onPress={() => router.push({ pathname: "/invoice/[id]", params: { id: b.id } })} />),
		sales: d.sl.slice(0, RECENT).map((s) => <ListItem key={s.id} title={s.cust && s.cust !== "-" ? `${s.id} · ${s.cust}` : s.id} subtitle={dfmt(s.date)} right={<AppText size="sm" weight="bold">{money(saleTotal(s))}</AppText>} onPress={() => router.push({ pathname: "/sale/[id]", params: { id: s.id } })} />)
	}[cur.key];

	return (
		<Card collapsible title="Branch records">
			<Stack>
				<KpiGrid>
					{can("Staff") ? <Half><Kpi label="Active staff" value={d.st.filter((x) => x.active).length} hint={d.st.length + " in total"} /></Half> : null}
					{can("Inventory") ? <Half><Kpi label="Garments in stock" value={d.gs.length} hint={d.status || "No stock yet"} /></Half> : null}
					{can("Booking") ? <Half><Kpi label="Open bookings" value={d.open} color={d.overdue ? "danger" : undefined} hint={d.overdue + " overdue"} /></Half> : null}
					{can("Invoice") ? <Half><Kpi label="Total billed" value={money(d.billed)} hint={money(d.collected) + " collected"} /></Half> : null}
					{can("Invoice") ? <Half><Kpi label="Outstanding balance" value={money(d.balance)} color={d.balance ? "warning" : undefined} hint={d.balance ? "Still to collect" : "All settled"} /></Half> : null}
					{can("Sales") ? <Half><Kpi label="Shoe and shirt sales" value={money(d.sales)} hint={plural(d.sl.length, "sale")} /></Half> : null}
				</KpiGrid>
				<Segmented value={cur.key} onChange={(k) => setTab(k as Tab)} options={shown.map((t) => [t.key, t.label, t.count] as [string, string, number])} />
				{rows.length ? <Stack>{rows}</Stack> : <Empty text={`No ${cur.label.toLowerCase()} records in this branch`} />}
				<LinkText label={"Open all " + cur.label.toLowerCase() + " records"} onPress={() => router.push(cur.link)} />
			</Stack>
		</Card>
	);
}
