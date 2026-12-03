import { useCallback, useEffect, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";

import { api } from "@/common/api/client";
import { refreshLists } from "@/common/api/sync";
import { saleCatIds } from "@/common/api/mappers";
import { exportQuery } from "@/common/api/exporter";
import { ExportAction } from "@/common/components/ui/ExportAction";
import { Pressable, Share, View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { TableScroll } from "@/common/components/ui/TableScroll";
import { Empty } from "@/common/components/ui/Empty";
import { DateField, FieldShell, SelectField } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { Half, KpiGrid, Kpi, PickRow, Row } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { Sheet } from "@/common/components/ui/Sheet";
import { PAY_MODES, TODAY } from "@/common/config/appConfig";
import { useBookings, useCfg, useCustomers, useInScope, useScope } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes, spacing } from "@/common/theme/tokens";
import { dfmt, money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import type { Cell, Col, ReportData, ReportType } from "../types/report.types";
import { GROUP_PERIODS, REPORT_TYPES, SALE_STATUS, TRANSFER_TYPES, USAGE, buildReport, defaultFilters, reportConfig } from "../utils/reportEngine";

const PAGE = 25;
const SUMMARY_TILES = 5;

const show = (c: Col, v: Cell | undefined) => {
	if (v === undefined || v === "") return c.type === "text" ? "-" : "";
	if (c.type === "money") return money(Number(v));
	if (c.type === "number") return Number(v).toLocaleString("en-IN");
	// The totals row writes "Total" in the first column even when that column holds dates, so only real dates are formatted.
	if (c.type === "date") return /^\d{4}-\d{2}$/.test(String(v)) || !/^\d{4}-\d{2}-\d{2}/.test(String(v)) ? String(v) : dfmt(String(v));
	return String(v);
};
const widthOf = (c: Col, first: boolean) => (c.type === "money" ? 120 : c.type === "number" ? 96 : c.type === "date" ? 116 : first ? 180 : 150);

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
	const saleCategories = useAppSelector((s) => s.sales.categories);
	// The product and category filters list what the shop has now, so both are read again whenever Reports comes into view.
	useFocusEffect(useCallback(() => { void refreshLists(["products", "saleCategories"]); }, []));
	const garments = useAppSelector((s) => s.inventory.garments);
	const expenses = useAppSelector((s) => s.expenses.expenses);
	const transfers = useAppSelector((s) => s.transfers.transfers);
	const staff = useAppSelector((s) => s.staff.staff);
	const branches = useAppSelector((s) => s.branches.branches);
	const discounts = useAppSelector((s) => s.discounts.requests);

	// The report names come from the same list the website reads, so both show identical names; the built-in list is the fallback.
	const [reportTypes, setReportTypes] = useState<{ type: string; group: string; label: string }[]>(REPORT_TYPES);
	useEffect(() => {
		let alive = true;
		api.get("/report/types").then((r) => {
			const rows: { type?: string; group?: string; label?: string }[] = r?.message?.data ?? r?.data ?? [];
			// Exactly the website's list: its order, its names and every report it offers (the ones this app does not work out itself are read from the server).
			const merged = rows.flatMap((x) => { if (!x.type || !x.label) return []; const base = REPORT_TYPES.find((t) => t.type === x.type); return [{ type: x.type, group: x.group || base?.group || "", label: x.label }]; });
			if (alive && merged.length) setReportTypes(merged);
		}).catch(() => undefined);
		return () => { alive = false; };
	}, []);
	const [typeKey, setType] = useState<string>("billing");
	const type = typeKey as ReportType;
	// A report this app has no engine for is read from the server, the way the website does.
	const remoteType = !REPORT_TYPES.some((t) => t.type === typeKey);
	const [f, setF] = useState(() => defaultFilters("billing", TODAY));
	const [pick, setPick] = useState(false);
	const [more, setMore] = useState(false);
	const [page, setPage] = useState(1);
	// Records read best as cards on a phone; the wide table is one tap away.
	const [table, setTable] = useState(false);
	const [boxW, setBoxW] = useState(0);
	const conf = reportConfig(type);
	const meta = reportTypes.find((r) => r.type === typeKey) ?? REPORT_TYPES.find((r) => r.type === typeKey) ?? { type: typeKey, group: "", label: typeKey };

	const change = (patch: Partial<typeof f>) => { setF((x) => ({ ...x, ...patch })); setPage(1); };
	const choose = (t: string) => { setType(t); setF(defaultFilters(t as ReportType, TODAY)); setPage(1); setMore(false); setPick(false); };

	const [remote, setRemote] = useState<{ key: string; data: ReportData } | null>(null);
	const remoteKey = remoteType ? JSON.stringify([typeKey, f.from, f.to, f.branch, f.search, f.status]) : "";
	useEffect(() => {
		if (!remoteType) return;
		let alive = true;
		api.get("/report/" + typeKey, { from: f.from, to: f.to, branch_id: scope.isBound ? scope.branchId : f.branch, search: f.search.trim(), status: f.status.trim(), limit: 0 }).then((r) => {
			const d = r?.data ?? r?.message?.data ?? r;
			if (alive) setRemote({ key: remoteKey, data: { title: meta.label, columns: d?.columns ?? [], rows: d?.rows ?? [], totals: d?.totals ?? null, note: d?.note } });
		}).catch((e) => { if (alive) { setRemote({ key: remoteKey, data: { title: meta.label, columns: [], rows: [], totals: null } }); toast(e instanceof Error ? e.message : "Could not load the report"); } });
		return () => { alive = false; };
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [remoteKey]);
	const data = useMemo(() => remoteType ? (remote?.key === remoteKey ? remote.data : { title: meta.label, columns: [], rows: [], totals: null } as ReportData) : buildReport(type, f, { bookings, customers, sales, products, garments, expenses, transfers, staff, branches, discounts, cfg, inBranch, today: TODAY }), [remoteType, remote, remoteKey, meta.label, type, f, bookings, customers, sales, products, garments, expenses, transfers, staff, branches, discounts, cfg, inBranch]);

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
	const branchLabel = scope.isBound ? branches.find((b) => b.id === scope.branchId)?.name : f.branch ? branches.find((b) => b.id === f.branch)?.name : null;
	const period = conf.hasDates ? dfmt(f.from) + " to " + dfmt(f.to) : "As of " + dfmt(TODAY);

	const productOptions = products.filter((p) => inBranch(p.branch) && (!f.branch || p.branch === f.branch)).map((p) => [p.id, `${p.name} (${p.sku})`] as [string, string]);
	const categoryOptions = [...new Set([...saleCategories.map((c) => c.name), ...products.map((p) => p.cat)].filter(Boolean))].sort().map((c) => [c, c] as [string, string]);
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

	// Columns keep their minimum width and grow to fill the card when the table is narrower than it; wider tables scroll sideways.
	// Each column is sized from its own content (the longest value across every row, and the longest word of its heading),
	// so no value or heading is clipped, whatever the report.
	const widths = useMemo(() => data.columns.map((c, i) => {
		const CH = 7.6;
		let longest = 0;
		for (const r of data.rows) longest = Math.max(longest, show(c, r[c.key]).length);
		if (data.totals) longest = Math.max(longest, show(c, data.totals[c.key]).length);
		const word = Math.max(...c.label.split(/\s+/).map((w) => w.length));
		const w = Math.max(longest, word) * CH + 28;
		return Math.round(Math.min(Math.max(w, widthOf(c, i === 0) * 0.7), 300));
	}), [data]);
	const natural = widths.reduce((n, w) => n + w, 0);
	const grow = boxW > natural ? boxW / natural : 1;
	// The table is given its full width outright (every column, whatever the screen), so nothing depends on how the rows size themselves
	// and every column can be reached by swiping sideways.
	const tableW = widths.reduce((n, w) => n + Math.floor(w * grow), 0);
	const cell = (c: Col, v: Cell | undefined, i: number, head?: boolean, bold?: boolean) => (
		<View key={c.key} style={{ width: Math.floor(widths[i] * grow), paddingVertical: 10, paddingHorizontal: 10, justifyContent: head ? "flex-end" : "flex-start" }}>
			<AppText size="sm" weight={head || bold ? "bold" : "regular"} color={head ? "muted" : "text"} align={c.type === "money" || c.type === "number" ? "right" : "left"}>{head ? c.label : show(c, v)}</AppText>
		</View>
	);
	const line = (key: string, children: React.ReactNode, tint?: boolean) => (
		<View key={key} style={{ flexDirection: "row", width: tableW, backgroundColor: tint ? colors.surface2 : "transparent", borderBottomWidth: 1, borderBottomColor: colors.border }}>{children}</View>
	);

	// One record as a card: its first column is the heading, the rest sit under it as label / value pairs.
	const record = (r: Record<string, Cell>, i: number, totals?: boolean) => {
		const [head, ...rest] = data.columns;
		const lead = rest[0] && rest[0].type === "money" ? rest[0] : undefined;
		const items = rest.filter((c) => c !== lead && show(c, r[c.key]) !== "" && show(c, r[c.key]) !== "-");
		return (
			<View key={(totals ? "t" : "r") + i} style={{ paddingVertical: 12, paddingHorizontal: spacing.s4, gap: 8, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: totals ? colors.surface2 : "transparent" }}>
				<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
					<AppText weight="bold" style={{ flex: 1 }} numberOfLines={2}>{totals ? "Total" : show(head, r[head.key])}</AppText>
					{lead ? <AppText weight="bold">{show(lead, r[lead.key])}</AppText> : null}
				</View>
				<View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 8 }}>
					{items.map((c) => (
						<View key={c.key} style={{ width: "50%", paddingRight: 10 }}>
							<AppText size="xs" color="muted" numberOfLines={1}>{c.label}</AppText>
							<AppText size="sm" numberOfLines={2}>{show(c, r[c.key])}</AppText>
						</View>
					))}
				</View>
			</View>
		);
	};

	return (
		<>
			<Screen title="Reports" right={<ExportAction path={"/report/" + type} name={`${type}-${f.from}-${f.to}`} title={"Download " + meta.label.toLowerCase()} query={exportQuery({ from: f.from, to: f.to, branch_id: scope.isBound ? scope.branchId : f.branch, search: f.search.trim(), group: usesGroupPeriod ? f.group : "", group_by: f.groupBy, usage: usesUsage ? f.usage : "", status: f.status, transfer_type: f.transferType, product_id: f.productId, category_id: f.categoryId ? saleCatIds.get(f.categoryId) : "", staff_id: f.staffId ? staff.find((s) => s.name === f.staffId)?.id : "", payment_mode: f.paymentMode })} />}>
				<FieldShell label="Report">
					<Pressable accessibilityRole="button" onPress={() => setPick(true)} style={{ minHeight: sizes.control, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: spacing.s3, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
						<AppText weight="bold">{meta.group} - {meta.label}</AppText>
						<Icon name="down" size={16} color={colors.muted} />
					</Pressable>
				</FieldShell>

				<Card collapsible title="Filters">
					<View style={{ gap: 12 }}>
						{conf.hasDates ? (
							<>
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

				<View style={{ marginTop: 12, flexDirection: "row", justifyContent: "flex-end" }}>
					<Button label={table ? "Show as cards" : "Show as table"} variant="ghost" size="sm" onPress={() => setTable((v) => !v)} />
				</View>
				<Card collapsible title={data.title} flush>
					{data.rows.length && !table ? (
						<View>
							{rows.map((r, ri) => record(r, ri))}
							{data.totals ? record(data.totals, 0, true) : null}
						</View>
					) : data.rows.length ? (
						<View onLayout={(e) => setBoxW(Math.floor(e.nativeEvent.layout.width))}>
							<TableScroll>
								<View style={{ width: Math.max(tableW, boxW) }}>
									{line("h", data.columns.map((c, i) => cell(c, undefined, i, true)), true)}
									{rows.map((r, ri) => line("r" + ri, data.columns.map((c, i) => cell(c, r[c.key], i))))}
									{data.totals ? line("t", data.columns.map((c, i) => cell(c, data.totals![c.key], i, false, true)), true) : null}
								</View>
							</TableScroll>
							{natural > boxW && boxW > 0 ? <AppText size="xs" color="muted" align="center" style={{ paddingVertical: 6 }}>Swipe sideways to see all {data.columns.length} columns</AppText> : null}
						</View>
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
				{reportTypes.map((r) => <PickRow key={r.type} title={r.group ? r.group + " - " + r.label : r.label} on={r.type === typeKey} onPress={() => choose(r.type)} />)}
			</Sheet>
		</>
	);
}
