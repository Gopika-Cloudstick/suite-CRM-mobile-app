import { useMemo, useState } from "react";
import { Pressable, ScrollView, Share, View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { DateField, FieldShell, SelectField } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { RANGES, RangeChips } from "@/common/components/ui/RangeChips";
import { Half, KpiGrid, Kpi, PickRow, Row } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { Sheet } from "@/common/components/ui/Sheet";
import { PAY_MODES, TODAY } from "@/common/config/appConfig";
import { useBookings, useCfg, useCustomers, useInScope, useScope } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes, spacing } from "@/common/theme/tokens";
import { dfmt, money } from "@/common/utils/format";
import { rangeFrom } from "@/common/utils/range";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import type { Cell, Col, ReportType } from "../types/report.types";
import { GROUP_PERIODS, REPORT_TYPES, SALE_STATUS, TRANSFER_TYPES, USAGE, buildReport, defaultFilters, reportConfig } from "../utils/reportEngine";

const PAGE = 25;
const SUMMARY_TILES = 5;

const show = (c: Col, v: Cell | undefined) => {
	if (v === undefined || v === "") return c.type === "text" ? "-" : "";
	if (c.type === "money") return money(Number(v));
	if (c.type === "number") return Number(v).toLocaleString("en-IN");
	if (c.type === "date") return /^\d{4}-\d{2}$/.test(String(v)) ? String(v) : dfmt(String(v));
	return String(v);
};
const widthOf = (c: Col, first: boolean) => (c.type === "money" ? 110 : c.type === "number" ? 92 : c.type === "date" ? 112 : first ? 170 : 140);

// Pick a report, set the filters it offers, then read it, share it or page through it.
export default function ReportsPage() {
	const { colors } = useTheme();
	const cfg = useCfg();
	const scope = useScope();
	const inBranch = useInScope();
	const bookings = useBookings();
	const customers = useCustomers();
	const sales = useAppSelector((s) => s.sales.sales);
	const products = useAppSelector((s) => s.sales.products);
	const garments = useAppSelector((s) => s.inventory.garments);
	const expenses = useAppSelector((s) => s.expenses.expenses);
	const transfers = useAppSelector((s) => s.transfers.transfers);
	const staff = useAppSelector((s) => s.staff.staff);
	const branches = useAppSelector((s) => s.branches.branches);
	const discounts = useAppSelector((s) => s.discounts.requests);

	const [type, setType] = useState<ReportType>("billing");
	const [f, setF] = useState(() => defaultFilters("billing", TODAY));
	const [pick, setPick] = useState(false);
	const [more, setMore] = useState(false);
	const [page, setPage] = useState(1);
	const conf = reportConfig(type);
	const meta = REPORT_TYPES.find((r) => r.type === type)!;

	const change = (patch: Partial<typeof f>) => { setF((x) => ({ ...x, ...patch })); setPage(1); };
	const choose = (t: ReportType) => { setType(t); setF(defaultFilters(t, TODAY)); setPage(1); setMore(false); setPick(false); };

	const data = useMemo(() => buildReport(type, f, { bookings, customers, sales, products, garments, expenses, transfers, staff, branches, discounts, cfg, inBranch, today: TODAY }), [type, f, bookings, customers, sales, products, garments, expenses, transfers, staff, branches, discounts, cfg, inBranch]);

	const inView = branches.filter((b) => inBranch(b.id));
	const pages = Math.max(1, Math.ceil(data.rows.length / PAGE));
	const at = Math.min(page, pages);
	const rows = data.rows.slice((at - 1) * PAGE, at * PAGE);
	const tiles = data.totals ? data.columns.filter((c) => (c.type === "money" || c.type === "number") && typeof data.totals![c.key] === "number").slice(0, SUMMARY_TILES) : [];

	const usesGroupPeriod = conf.hasGroup && (f.groupBy === "period" || !conf.groupByOptions);
	const usesUsage = conf.hasUsage && (!conf.groupByOptions || f.groupBy === "garment");
	const extra = [f.status, f.transferType, f.productId, f.categoryId, f.staffId, f.paymentMode].filter(Boolean).length;
	const hasMore = usesGroupPeriod || usesUsage || conf.hasSalesFilters || !!conf.statusLabel || conf.hasTransferType;
	const dirty = JSON.stringify({ ...f, search: "" }) !== JSON.stringify({ ...defaultFilters(type, TODAY), search: "" });
	const preset = RANGES.map(([k]) => k).find((k) => f.to === TODAY && f.from === rangeFrom(k)) ?? "";
	const branchLabel = scope.isBound ? branches.find((b) => b.id === scope.branchId)?.name : f.branch ? branches.find((b) => b.id === f.branch)?.name : null;
	const period = conf.hasDates ? dfmt(f.from) + " to " + dfmt(f.to) : "As of " + dfmt(TODAY);

	const productOptions = products.map((p) => [p.id, `${p.name} (${p.sku})`] as [string, string]);
	const categoryOptions = [...new Set(products.map((p) => p.cat).filter(Boolean))].sort().map((c) => [c, c] as [string, string]);
	const staffOptions = staff.filter((s) => s.active && inBranch(s.branch || undefined) && (!f.branch || s.branch === f.branch)).map((s) => [s.name, s.name] as [string, string]);

	const share = async () => {
		const q = (v: Cell | undefined) => { const t = v === undefined ? "" : String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
		const lines = [data.columns.map((c) => q(c.label)).join(","), ...data.rows.map((r) => data.columns.map((c) => q(r[c.key])).join(",")), ...(data.totals ? [data.columns.map((c) => q(data.totals![c.key])).join(",")] : [])];
		try {
			await Share.share({ title: data.title, message: [data.title + " (" + period + ")", ...lines].join("\n") });
		} catch {
			toast("Sharing is not available");
		}
	};

	const cell = (c: Col, v: Cell | undefined, i: number, head?: boolean, bold?: boolean) => (
		<View key={c.key} style={{ width: widthOf(c, i === 0), paddingVertical: 9, paddingHorizontal: 10 }}>
			<AppText size="sm" weight={head || bold ? "bold" : "regular"} color={head ? "muted" : "text"} align={c.type === "money" || c.type === "number" ? "right" : "left"} numberOfLines={head ? 2 : 3}>{head ? c.label : show(c, v)}</AppText>
		</View>
	);
	const line = (key: string, children: React.ReactNode, tint?: boolean) => (
		<View key={key} style={{ flexDirection: "row", backgroundColor: tint ? colors.surface2 : "transparent", borderBottomWidth: 1, borderBottomColor: colors.border }}>{children}</View>
	);

	return (
		<>
			<Screen title="Reports">
				<FieldShell label="Report">
					<Pressable accessibilityRole="button" onPress={() => setPick(true)} style={{ minHeight: sizes.control, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: spacing.s3, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
						<AppText weight="bold">{meta.group} - {meta.label}</AppText>
						<Icon name="down" size={16} color={colors.muted} />
					</Pressable>
				</FieldShell>

				<Card title="Filters">
					<View style={{ gap: 12 }}>
						{conf.hasDates ? (
							<>
								<RangeChips value={preset} onChange={(k) => change({ from: rangeFrom(k), to: TODAY })} bleed={false} />
								<Row>
									<View style={{ flex: 1 }}><DateField label="From" max={f.to} value={f.from} onChange={(v) => change({ from: v })} /></View>
									<View style={{ flex: 1 }}><DateField label="To" min={f.from} max={TODAY} value={f.to} onChange={(v) => change({ to: v })} /></View>
								</Row>
							</>
						) : null}
						{scope.all ? <SelectField label="Branch" value={f.branch} onChange={(v) => change({ branch: v, staffId: "" })} options={inView.map((b) => [b.id, b.name])} placeholder="All branches" /> : null}
						{conf.groupByOptions ? <SelectField label="Group by" value={f.groupBy} onChange={(v) => change({ groupBy: v })} options={conf.groupByOptions.map((o) => [o.value, o.label])} /> : null}
						{conf.hasSearch ? <SearchBox flat value={f.search} onChangeText={(v) => change({ search: v })} placeholder="Search this report" /> : null}
						{hasMore ? (
							<Button label={more ? "Hide filters" : "More filters" + (extra ? ` (${extra})` : "")} variant="ghost" size="sm" onPress={() => setMore((v) => !v)} />
						) : null}
						{hasMore && more ? (
							<View style={{ gap: 12 }}>
								{usesGroupPeriod ? <SelectField label="Period" value={f.group} onChange={(v) => change({ group: v as typeof f.group })} options={GROUP_PERIODS.map((o) => [o.value, o.label])} /> : null}
								{usesUsage ? <SelectField label="Usage" value={f.usage} onChange={(v) => change({ usage: v })} options={USAGE.map((o) => [o.value, o.label])} /> : null}
								{conf.hasSalesFilters ? (
									<>
										<SelectField label="Product" value={f.productId} onChange={(v) => change({ productId: v })} options={productOptions} placeholder="All products" />
										<SelectField label="Category" value={f.categoryId} onChange={(v) => change({ categoryId: v })} options={categoryOptions} placeholder="All categories" />
										<SelectField label="Staff" value={f.staffId} onChange={(v) => change({ staffId: v })} options={staffOptions} placeholder="All staff" />
										<SelectField label="Payment mode" value={f.paymentMode} onChange={(v) => change({ paymentMode: v })} options={PAY_MODES} placeholder="All modes" />
										<SelectField label="Bill status" value={f.status || "completed"} onChange={(v) => change({ status: v })} options={SALE_STATUS.map((o) => [o.value, o.label])} />
									</>
								) : null}
								{conf.statusLabel && conf.statusOptions ? <SelectField label={conf.statusLabel} value={f.status} onChange={(v) => change({ status: v })} options={conf.statusOptions.map((o) => [o.value, o.label])} placeholder="Any" /> : null}
								{conf.hasTransferType ? <SelectField label="Transfer type" value={f.transferType} onChange={(v) => change({ transferType: v })} options={TRANSFER_TYPES.map((o) => [o.value, o.label])} placeholder="Any" /> : null}
							</View>
						) : null}
						{dirty ? <Button label="Reset filters" variant="ghost" size="sm" onPress={() => { setF((x) => ({ ...defaultFilters(type, TODAY), search: x.search })); setPage(1); }} /> : null}
					</View>
				</Card>

				<View style={{ marginTop: 12, gap: 2 }}>
					<AppText size="sm" color="muted">{period} · {branchLabel ?? "All branches"} · {data.rows.length} {data.rows.length === 1 ? "record" : "records"}</AppText>
				</View>

				{tiles.length ? (
					<View style={{ marginTop: 12 }}>
						<KpiGrid>{tiles.map((c) => <Half key={c.key}><Kpi label={c.label} value={show(c, data.totals![c.key])} /></Half>)}</KpiGrid>
					</View>
				) : null}

				<Card title={data.title} flush>
					{data.rows.length ? (
						<ScrollView horizontal showsHorizontalScrollIndicator={false}>
							<View>
								{line("h", data.columns.map((c, i) => cell(c, undefined, i, true)), true)}
								{rows.map((r, ri) => line("r" + ri, data.columns.map((c, i) => cell(c, r[c.key], i))))}
								{data.totals ? line("t", data.columns.map((c, i) => cell(c, data.totals![c.key], i, false, true)), true) : null}
							</View>
						</ScrollView>
					) : <View style={{ padding: spacing.s4 }}><Empty title="No records" text="Nothing matches the selected filters." /></View>}
				</Card>
				{data.note && data.rows.length ? <AppText size="xs" color="muted" style={{ marginTop: 6 }}>{data.note}</AppText> : null}

				{pages > 1 ? (
					<View style={{ marginTop: 12 }}>
						<Row between>
							<Button label="Previous" variant="ghost" size="sm" disabled={at <= 1} onPress={() => setPage(at - 1)} />
							<AppText size="sm" color="muted">Page {at} of {pages}</AppText>
							<Button label="Next" variant="ghost" size="sm" disabled={at >= pages} onPress={() => setPage(at + 1)} />
						</Row>
					</View>
				) : null}

				<View style={{ marginTop: 12 }}>
					<Button label="Share as CSV" icon="download" variant="ghost" block disabled={!data.rows.length} onPress={share} />
				</View>
			</Screen>

			<Sheet visible={pick} title="Choose report" onClose={() => setPick(false)}>
				{REPORT_TYPES.map((r) => <PickRow key={r.type} title={r.label} subtitle={r.group} on={r.type === type} onPress={() => choose(r.type)} />)}
			</Sheet>
		</>
	);
}
