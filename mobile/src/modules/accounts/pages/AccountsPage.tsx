import { useState } from "react";
import { View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { Half, Kpi, KpiGrid, ListItem } from "@/common/components/ui/Rows";
import { RangeChips } from "@/common/components/ui/RangeChips";
import { useBookings, useInScope } from "@/common/hooks/useLookups";
import { dfmt, money, plural } from "@/common/utils/format";
import { inRange } from "@/common/utils/range";
import { useAppSelector } from "@/store/hooks";
import { balOf, invTotal, paidOf } from "@/modules/bookings/utils/bookingMath";

interface Day {
	invoices: number;
	billed: number;
	collected: number;
}

const REFUND = /^Security deposit of ₹([\d.]+) refunded/;

// Everything here is worked out from the bookings and sales in view, for the chosen range.
export default function AccountsPage() {
	const [range, setRange] = useState("7d");
	const [tab, setTab] = useState("overview");
	const bookings = useBookings();
	const inBranch = useInScope();
	const allSales = useAppSelector((s) => s.sales.sales);

	const sales = allSales.filter((x) => inBranch(x.branch));
	const saleSum = (x: (typeof sales)[number]) => x.total ?? x.items.reduce((t, i) => t + i[1] * i[2], 0);
	const days: Record<string, Day> = {};
	const day = (d: string) => (days[d] ??= { invoices: 0, billed: 0, collected: 0 });

	let gross = 0;
	let refunded = 0;
	let billed = 0;
	let invoices = 0;
	let advance = 0;
	bookings.forEach((b) => {
		const inv = b.invoice;
		if (inv && b.status !== "cancelled" && inv.status !== "cancelled" && inRange(range, inv.date)) {
			invoices += 1;
			billed += invTotal(b);
			advance += Math.min(paidOf(b), inv.advance);
			day(inv.date).invoices += 1;
			day(inv.date).billed += invTotal(b);
		}
		inv?.payments.forEach((p) => { if (inRange(range, p.date)) { gross += p.amt; day(p.date).collected += p.amt; } });
		b.history.forEach(([text, at]) => { const m = REFUND.exec(text); if (m && inRange(range, at.slice(0, 10))) refunded += Number(m[1]); });
	});
	sales.forEach((x) => {
		if (!inRange(range, x.date)) return;
		if (x.status === "cancelled") { refunded += saleSum(x); return; }
		billed += saleSum(x);
		invoices += 1;
		day(x.date).invoices += 1;
		day(x.date).billed += saleSum(x);
		(x.payments ?? []).forEach((p) => { gross += p.amt; day(x.date).collected += p.amt; });
	});
	const outstanding = bookings.filter((b) => b.status !== "cancelled").reduce((s, b) => s + balOf(b), 0);

	const kpis: [string, string | number, "success" | "warning" | undefined][] = [
		["Payment received (gross)", money(gross), "success"],
		["Refunded / returned", money(refunded), undefined],
		["Net cash collected", money(gross - refunded), "success"],
		["Total billing", money(billed), undefined],
		["Invoices generated", invoices, undefined],
		["Advance collected", money(advance), undefined],
		["Outstanding balance", money(outstanding), outstanding ? "warning" : undefined]
	];
	const rows = Object.entries(days).sort((a, b) => (a[0] < b[0] ? 1 : -1));

	return (
		<Screen title="Accounts">
			<RangeChips value={range} onChange={setRange} />
			<View style={{ height: 12 }} />
			<Segmented value={tab} onChange={setTab} options={[["overview", "Overview"], ["day", "Day-wise billing"]]} />
			{tab === "overview" ? (
				<KpiGrid>{kpis.map(([l, v, c]) => <Half key={l}><Kpi label={l} value={v} color={c} /></Half>)}</KpiGrid>
			) : (
				<View style={{ gap: 12 }}>
					{rows.length ? rows.map(([d, r]) => (
						<ListItem key={d} title={dfmt(d)} subtitle={plural(r.invoices, "invoice")} right={<><AppText weight="bold">{money(r.billed)}</AppText><AppText size="sm" color="muted">Collected {money(r.collected)}</AppText></>} />
					)) : <Empty text="Nothing billed in this period" />}
				</View>
			)}
		</Screen>
	);
}
