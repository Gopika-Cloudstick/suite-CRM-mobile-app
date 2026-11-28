import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { FieldShell } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { PickRow, Row } from "@/common/components/ui/Rows";
import { RangeChips } from "@/common/components/ui/RangeChips";
import { Sheet } from "@/common/components/ui/Sheet";
import { useBookings, useCfg, useCustomers, useInScope, useScopedCustomers, useScopedExpenses, useScopedGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes, spacing } from "@/common/theme/tokens";
import { dshort, titleCase } from "@/common/utils/format";
import { inRange } from "@/common/utils/range";
import { PAY_MODES } from "@/common/config/appConfig";
import { useAppSelector } from "@/store/hooks";
import { statusOf } from "@/common/utils/status";
import { toast } from "@/common/utils/toast";
import { balOf, effStatus, invTotal } from "@/modules/bookings/utils/bookingMath";
import { STATIC_REPORTS } from "../demo/demo-reports";
import type { Cell, ReportDef } from "../types/report.types";

export default function ReportsPage() {
	const { colors } = useTheme();
	const cfg = useCfg();
	const bookings = useBookings();
	const customers = useScopedCustomers();
	const expenses = useScopedExpenses();
	const garments = useScopedGarments();
	const allCustomers = useCustomers();
	const inBranch = useInScope();
	const allSales = useAppSelector((s) => s.sales.sales);
	const [key, setKey] = useState("billing");
	const [range, setRange] = useState("7d");
	const [pick, setPick] = useState(false);

	const reports = useMemo<Record<string, ReportDef>>(() => {
		const n = (v: number) => v.toLocaleString("en-IN");
		const nameOf = (id: string) => allCustomers.find((c) => c.id === id)?.name ?? "";
		const sum = (xs: number[]) => xs.reduce((s, v) => s + v, 0);
		const live = bookings.filter((b) => b.invoice && b.status !== "cancelled" && b.invoice.status !== "cancelled" && inRange(range, b.invoice.date));
		const sales = allSales.filter((x) => x.status === "completed" && inBranch(x.branch) && inRange(range, x.date));
		const saleSub = (x: (typeof sales)[number]) => x.items.reduce((t, i) => t + i[1] * i[2], 0);
		const saleTot = (x: (typeof sales)[number]) => x.total ?? saleSub(x);
		const pays = [
			...bookings.flatMap((b) => (b.invoice?.payments ?? []).filter((p) => inRange(range, p.date)).map((p) => ({ date: p.date, ref: b.invoice!.no, who: nameOf(b.cust), mode: p.mode, amt: p.amt }))),
			...sales.flatMap((x) => (x.payments ?? []).map((p) => ({ date: x.date, ref: x.id, who: x.cust, mode: p.mode, amt: p.amt })))
		].sort((a, b) => (a.date < b.date ? 1 : -1));
		const modeKey = (m: string) => PAY_MODES.find(([k, l]) => k === m || l.toLowerCase() === m.toLowerCase())?.[0] ?? m;
		const modes = PAY_MODES.map(([k, l]) => { const rows = pays.filter((p) => modeKey(p.mode) === k); return [l, rows.length, n(sum(rows.map((p) => p.amt)))]; });
		return {
		...STATIC_REPORTS,
		sales: { group: "Sales", title: "Sales report", cols: ["Date", "Sale", "Customer", "Subtotal", "Discount", "Tax", "Total"], rows: sales.map((x) => [dshort(x.date), x.id, x.cust, n(saleSub(x)), n(x.discount ?? 0), n(x.tax ?? 0), n(saleTot(x))]), totals: ["Total", sales.length, "", n(sum(sales.map(saleSub))), n(sum(sales.map((x) => x.discount ?? 0))), n(sum(sales.map((x) => x.tax ?? 0))), n(sum(sales.map(saleTot)))] },
		billing: { group: "Finance", title: "Billing report", cols: ["Invoice", "Date", "Customer", "Subtotal", "Tax", "Total", "Balance"], rows: live.map((b) => [b.invoice!.no, dshort(b.invoice!.date), nameOf(b.cust), n(b.invoice!.sub - b.invoice!.discount), n(b.invoice!.tax), n(invTotal(b)), n(balOf(b))]), totals: ["Total", "", "", n(sum(live.map((b) => b.invoice!.sub - b.invoice!.discount))), n(sum(live.map((b) => b.invoice!.tax))), n(sum(live.map(invTotal))), n(sum(live.map(balOf)))] },
		payment: { group: "Finance", title: "Payment report", cols: ["Paid on", "Reference", "Customer", "Mode", "Amount"], rows: pays.map((p) => [dshort(p.date), p.ref, p.who, titleCase(p.mode), n(p.amt)]), totals: ["Total", "", "", "", n(sum(pays.map((p) => p.amt)))] },
		"payment-mode": { group: "Finance", title: "Payment mode report", cols: ["Mode", "Payments", "Amount"], rows: modes, totals: ["Total", pays.length, n(sum(pays.map((p) => p.amt)))] },
		expense: { group: "Finance", title: "Expense report", cols: ["Date", "Voucher", "Category", "Mode", "Amount"], rows: expenses.filter((e) => inRange(range, e.date)).map((e) => [dshort(e.date), e.voucher, e.cat, titleCase(e.mode), e.amount.toLocaleString("en-IN")]), totals: ["Total", "", "", "", expenses.filter((e) => inRange(range, e.date)).reduce((s, e) => s + e.amount, 0).toLocaleString("en-IN")] },
		booking: { group: "Operations", title: "Booking report", cols: ["Booking", "Date", "Customer", "Pickup", "Return", "Status", "Total"], rows: bookings.filter((b) => inRange(range, b.booked)).map((b) => [b.id, dshort(b.booked), customers.find((c) => c.id === b.cust)?.name ?? "", dshort(b.pickup), dshort(b.ret), statusOf(effStatus(b, cfg))[0], invTotal(b).toLocaleString("en-IN")]), totals: null },
		"product-usage": { group: "Inventory", title: "Product usage report", cols: ["Garment", "Category", "Total rentals", "In period"], rows: garments.slice(0, 5).map((g) => [g.name, g.cat, g.rents, Math.ceil(g.rents / 6)]), totals: null },
		customer: { group: "People", title: "Customer report", cols: ["Customer", "ID", "Phone", "Bookings", "Pending"], rows: customers.filter((c) => c.type === "rental").map((c) => [c.name, c.code, c.phone, bookings.filter((b) => b.cust === c.id).length, bookings.filter((b) => b.cust === c.id).reduce((s, b) => s + balOf(b), 0).toLocaleString("en-IN")]), totals: null }
	};
	}, [expenses, bookings, customers, garments, cfg, range, allCustomers, allSales, inBranch]);

	const r = reports[key];
	const cell = (c: Cell, i: number, head?: boolean) => (
		<View key={i} style={{ minWidth: 92, paddingVertical: 9, paddingHorizontal: 10 }}>
			<AppText size="sm" weight={head ? "bold" : "regular"} color={head ? "muted" : "text"} numberOfLines={1}>{String(c)}</AppText>
		</View>
	);
	const line = (cells: Cell[], k: string, head?: boolean) => (
		<View key={k} style={{ flexDirection: "row", backgroundColor: head ? colors.surface2 : "transparent", borderBottomWidth: 1, borderBottomColor: colors.border }}>{cells.map((c, i) => cell(c, i, head))}</View>
	);

	return (
		<>
			<Screen title="Reports">
				<FieldShell label="Report">
					<Pressable accessibilityRole="button" onPress={() => setPick(true)} style={{ minHeight: sizes.control, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: spacing.s3, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
						<AppText weight="bold">{r.group} - {r.title}</AppText>
						<Icon name="down" size={16} color={colors.muted} />
					</Pressable>
				</FieldShell>
				<View style={{ height: 12 }} />
				<RangeChips value={range} onChange={setRange} />
				<Card title={r.title}>
					<ScrollView horizontal showsHorizontalScrollIndicator={false}>
						<View>
							{line(r.cols, "h", true)}
							{r.rows.map((row, i) => line(row, String(i)))}
							{r.totals ? line(r.totals, "t", true) : null}
						</View>
					</ScrollView>
				</Card>
				<View style={{ marginTop: 12 }}>
					<Row>
						<Button label="Excel" icon="download" variant="ghost" flex={1} onPress={() => toast("Export is not available in the demo build")} />
						<Button label="PDF" icon="download" variant="ghost" flex={1} onPress={() => toast("Export is not available in the demo build")} />
					</Row>
				</View>
			</Screen>
			<Sheet visible={pick} title="Choose report" onClose={() => setPick(false)}>
				{Object.entries(reports).map(([k, d]) => <PickRow key={k} title={d.title} subtitle={d.group} on={k === key} onPress={() => { setKey(k); setPick(false); }} />)}
			</Sheet>
		</>
	);
}
