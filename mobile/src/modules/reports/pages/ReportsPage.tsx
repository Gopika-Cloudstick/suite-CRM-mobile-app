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
import { DateField, FieldShell, SelectField, TextField } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { Half, KpiGrid, Kpi, PickRow, Row } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { Sheet } from "@/common/components/ui/Sheet";
import { PAY_MODES, TODAY } from "@/common/config/appConfig";
import { useInScope, useScope } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes, spacing } from "@/common/theme/tokens";
import { dfmt, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import type { Cell, Col, ReportData, ReportType } from "../types/report.types";
import { GROUP_PERIODS, REPORT_TYPES, SALE_STATUS, TRANSFER_TYPES, USAGE, defaultFilters, reportConfig } from "../utils/reportEngine";

const PAGE = 25;

/** One report as the server answers it: its title, columns, the rows of this page, the totals row and the paging. */
interface Served extends ReportData { total: number; page: number; totalPages: number }
const toServed = (d: any, fallbackTitle: string): Served => ({
	title: d?.title || fallbackTitle,
	columns: Array.isArray(d?.columns) ? d.columns : [],
	rows: Array.isArray(d?.rows) ? d.rows : [],
	totals: d?.totals ?? null,
	note: d?.note,
	total: Number(d?.total ?? d?.rows?.length ?? 0),
	page: Number(d?.page) || 1,
	totalPages: Math.max(1, Number(d?.total_pages) || 1)
});

// The search waits for a pause in typing before asking the server, as on the website.
function useDebounced<T>(value: T, ms = 350): T {
	const [v, setV] = useState(value);
	useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
	return v;
}
const SUMMARY_TILES = 5;

// Money as the website writes it: rupees with exactly two decimals (Indian grouping), a minus sign in front of a negative.
const rupees = (v: Cell) => { const n = Number(v) || 0; return (n < 0 ? "-" : "") + "₹" + Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };

// Cell text exactly as the website shows it: nothing -> "-" (text) or blank, money in rupees, numbers grouped the Indian way, dates as day-month-year
// (a "YYYY-MM" month and a "YYYY-MM-DD HH:MM" date-time are handled too).
const show = (c: Col, v: Cell | undefined | null) => {
	if (v === undefined || v === null || v === "") return c.type === "text" ? "-" : "";
	if (c.type === "money") return rupees(v);
	if (c.type === "number") return typeof v === "number" ? v.toLocaleString("en-IN") : String(v);
	if (c.type === "date") {
		const t = String(v);
		if (/^\d{4}-\d{2}$/.test(t)) return t;
		if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(t)) return dfmt(t.slice(0, 10)) + " " + t.slice(11, 16);
		return dfmt(t);
	}
	return String(v);
};
// A totals cell: a word (such as "Total") is text whatever the column type; the billing register says what its totals leave out.
const showTotal = (c: Col, v: Cell | undefined, title: string) => {
	if (v === undefined) return "";
	const text = show(typeof v === "string" ? { ...c, type: "text" } : c, v);
	return title === "Billing Register" && typeof v === "string" ? text + " (excl. cancelled & replaced)" : text;
};
// The website's column widths: first text column 190, other text 150, money 130, number 100, date 150.
const widthOf = (c: Col, first: boolean) => (first && c.type === "text" ? 190 : c.type === "money" ? 130 : c.type === "number" ? 100 : c.type === "date" ? 150 : 150);

// Pick a report, set the filters it offers, then read it, share it or page through it.
export default function ReportsPage() {
	const { colors } = useTheme();
	const scope = useScope();
	const inBranch = useInScope();
	const products = useAppSelector((s) => s.sales.products);
	const saleCategories = useAppSelector((s) => s.sales.categories);
	// The product and category filters list what the shop has now, so both are read again whenever Reports comes into view.
	useFocusEffect(useCallback(() => { void refreshLists(["products", "saleCategories"]); }, []));
	const staff = useAppSelector((s) => s.staff.staff);
	const branches = useAppSelector((s) => s.branches.branches);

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
	const [f, setF] = useState(() => defaultFilters("billing", TODAY));
	const [pick, setPick] = useState(false);
	const [more, setMore] = useState(false);
	const [page, setPage] = useState(1);
	// The table is the website's layout and the default; cards are an optional view for reading one record at a time.
	const [table, setTable] = useState(true);
	const [boxW, setBoxW] = useState(0);
	const conf = reportConfig(type);
	const meta = reportTypes.find((r) => r.type === typeKey) ?? REPORT_TYPES.find((r) => r.type === typeKey) ?? { type: typeKey, group: "", label: typeKey };

	// The branch worked in: the one picked in the app's branch switcher (or the login's own), else the dropdown below.
	const branchSel = scope.all ? f.branch : scope.branchId;
	const change = (patch: Partial<typeof f>) => { setF((x) => ({ ...x, ...patch })); setPage(1); };
	const choose = (t: string) => { setType(t); setF(defaultFilters(t as ReportType, TODAY)); setPage(1); setMore(false); setPick(false); };

	// Every report is worked out by the server, the one source the website reads too, so the columns, rows, totals and titles are the same in
	// both. These are the website's own parameters. Nothing is calculated on the phone, so the two can never drift apart.
	const search = useDebounced(f.search);
	const usesGroupPeriod = conf.hasGroup && (f.groupBy === "period" || !conf.groupByOptions);
	const usesUsage = conf.hasUsage;
	const reportQuery = useMemo(() => ({
		from: f.from, to: f.to, branch_id: branchSel, search: search.trim(),
		group: usesGroupPeriod ? f.group : undefined, group_by: f.groupBy || undefined, usage: usesUsage ? f.usage : undefined,
		status: f.status.trim(), transfer_type: f.transferType,
		product_id: conf.hasSalesFilters ? f.productId : undefined,
		category_id: conf.hasSalesFilters && f.categoryId ? saleCatIds.get(f.categoryId) : undefined,
		staff_id: conf.hasSalesFilters && f.staffId ? staff.find((s) => s.name === f.staffId)?.id : undefined,
		payment_mode: conf.hasSalesFilters ? f.paymentMode : undefined
	}), [f, search, branchSel, conf, usesGroupPeriod, usesUsage, staff]);
	const fetchKey = JSON.stringify([typeKey, reportQuery, page]);
	const [served, setServed] = useState<{ key: string; type: string; data: Served } | null>(null);
	const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
	const [attempt, setAttempt] = useState(0);
	useEffect(() => {
		let alive = true;
		api.get("/report/" + typeKey, { ...reportQuery, page, limit: PAGE }).then((r) => {
			const d = r?.data ?? r?.message?.data ?? r;
			if (alive) setServed({ key: fetchKey, type: typeKey, data: toServed(d, meta.label) });
		}).catch((e) => { if (alive) setFailed({ key: fetchKey, message: e instanceof Error && e.message ? e.message : "Could not load the report" }); });
		return () => { alive = false; };
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [fetchKey, attempt]);
	const current = served?.key === fetchKey ? served.data : null;
	const loading = !current && failed?.key !== fetchKey;
	const error = failed?.key === fetchKey ? failed.message : "";
	// While the next page or filter of the SAME report is loading, its last answer stays on screen (as on the website) instead of flashing empty;
	// another report never shows the previous report's table.
	const data: Served = current ?? (served?.type === typeKey ? served.data : null) ?? { title: meta.label, columns: [], rows: [], totals: null, total: 0, page: 1, totalPages: 1 };

	const inView = branches.filter((b) => inBranch(b.id));
	const pages = Math.max(1, data.totalPages);
	const at = Math.min(page, pages);
	const rows = data.rows;
	const tiles = data.totals ? data.columns.filter((c) => (c.type === "money" || c.type === "number") && typeof data.totals![c.key] === "number").slice(0, SUMMARY_TILES) : [];

	const extra = [conf.hasSalesFilters ? f.status : "", f.transferType, f.productId, f.categoryId, f.staffId, f.paymentMode].filter(Boolean).length;
	const hasMore = (conf.hasGroup && (f.groupBy === "period" || !conf.groupByOptions)) || (conf.hasUsage && (!conf.groupByOptions || f.groupBy === "garment")) || conf.hasSalesFilters || conf.hasTransferType;
	const dirty = JSON.stringify({ ...f, search: "" }) !== JSON.stringify({ ...defaultFilters(type, TODAY), search: "" });
	const branchLabel = branchSel ? branches.find((b) => b.id === branchSel)?.name : null;
	const period = conf.hasDates ? dfmt(f.from) + " to " + dfmt(f.to) : "As of " + dfmt(TODAY);

	const productOptions = products.filter((p) => inBranch(p.branch) && (!f.branch || p.branch === f.branch)).map((p) => [p.id, `${p.name} (${p.sku})`] as [string, string]);
	const categoryOptions = [...new Set([...saleCategories.map((c) => c.name), ...products.map((p) => p.cat)].filter(Boolean))].sort().map((c) => [c, c] as [string, string]);
	const staffOptions = staff.filter((s) => s.active && inBranch(s.branch || undefined) && (!f.branch || s.branch === f.branch)).map((s) => [s.name, s.name] as [string, string]);

	const [sharing, setSharing] = useState(false);
	const share = async () => {
		if (sharing) return;
		setSharing(true);
		const q = (v: Cell | undefined) => { const t = v === undefined ? "" : String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
		try {
			// The screen holds one page, so every row of the report is read from the server for sharing.
			const r = await api.get("/report/" + typeKey, { ...reportQuery, limit: 0 });
			const all = toServed(r?.data ?? r?.message?.data ?? r, meta.label);
			const lines = [all.columns.map((c) => q(titleCase(c.label))).join(","), ...all.rows.map((row) => all.columns.map((c) => q(row[c.key])).join(",")), ...(all.totals ? [all.columns.map((c) => q(all.totals![c.key])).join(",")] : [])];
			await Share.share({ title: all.title, message: [all.title + " (" + period + ")", ...lines].join("\n") });
		} catch (e) {
			toast(e instanceof Error && e.message ? e.message : "Sharing is not available");
		} finally {
			setSharing(false);
		}
	};

	// Columns take the website's widths and grow to fill the card when the table is narrower than it; wider tables scroll sideways.
	const widths = data.columns.map((c, i) => widthOf(c, i === 0));
	const natural = widths.reduce((n, w) => n + w, 0);
	const grow = boxW > natural ? boxW / natural : 1;
	// The table is given its full width outright (every column, whatever the screen), so nothing depends on how the rows size themselves
	// and every column can be reached by swiping sideways.
	const tableW = widths.reduce((n, w) => n + Math.floor(w * grow), 0);
	const cell = (c: Col, v: Cell | undefined, i: number, head?: boolean, bold?: boolean, totalRow?: boolean) => (
		<View key={c.key} style={{ width: Math.floor(widths[i] * grow), paddingVertical: 10, paddingHorizontal: 10, justifyContent: head ? "flex-end" : "flex-start" }}>
			<AppText size="sm" weight={head || bold ? "bold" : "regular"} color={head ? "muted" : "text"} align={c.type === "money" || c.type === "number" ? "right" : "left"}>{head ? titleCase(c.label) : totalRow ? showTotal(c, v as Cell | undefined, data.title) : show(c, v)}</AppText>
		</View>
	);
	const line = (key: string, children: React.ReactNode, tint?: boolean) => (
		<View key={key} style={{ flexDirection: "row", width: tableW, backgroundColor: tint ? colors.surface2 : "transparent", borderBottomWidth: 1, borderBottomColor: colors.border }}>{children}</View>
	);

	// One record as a card: its first column is the heading, the rest sit under it as label / value pairs.
	const record = (r: Record<string, Cell>, i: number, totals?: boolean) => {
		const [head, ...rest] = data.columns;
		const sh = (c: Col, v: Cell | undefined) => (totals ? showTotal(c, v, data.title) : show(c, v));
		const lead = rest[0] && rest[0].type === "money" ? rest[0] : undefined;
		const items = rest.filter((c) => c !== lead && sh(c, r[c.key]) !== "" && sh(c, r[c.key]) !== "-");
		return (
			<View key={(totals ? "t" : "r") + i} style={{ paddingVertical: 12, paddingHorizontal: spacing.s4, gap: 8, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: totals ? colors.surface2 : "transparent" }}>
				<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
					<AppText weight="bold" style={{ flex: 1 }} numberOfLines={2}>{totals ? (showTotal(head, r[head.key], data.title) || "Total") : show(head, r[head.key])}</AppText>
					{lead ? <AppText weight="bold">{show(lead, r[lead.key])}</AppText> : null}
				</View>
				<View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 8 }}>
					{items.map((c) => (
						<View key={c.key} style={{ width: "50%", paddingRight: 10 }}>
							<AppText size="xs" color="muted" numberOfLines={1}>{titleCase(c.label)}</AppText>
							<AppText size="sm" numberOfLines={2}>{show(c, r[c.key])}</AppText>
						</View>
					))}
				</View>
			</View>
		);
	};

	return (
		<>
			<Screen title="Reports" right={<ExportAction path={"/report/" + type} name={`${type}-${f.from}-${f.to}`} title={"Download " + meta.label.toLowerCase()} query={exportQuery({ ...reportQuery, filters: "" })} />}>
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
						{conf.statusLabel && conf.statusOptions ? <SelectField label={conf.statusLabel} value={f.status} onChange={(v) => change({ status: v })} options={conf.statusOptions.map((o) => [o.value, o.label])} placeholder="Any" /> : null}
						{conf.statusLabel && !conf.statusOptions ? <TextField label={conf.statusLabel} value={f.status} onChange={(v) => change({ status: v })} placeholder={conf.statusLabel} /> : null}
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
								{conf.hasTransferType ? <SelectField label="Transfer type" value={f.transferType} onChange={(v) => change({ transferType: v })} options={TRANSFER_TYPES.map((o) => [o.value, o.label])} placeholder="Any" /> : null}
							</View>
						) : null}
						{dirty ? <Button label="Reset filters" variant="ghost" size="sm" onPress={() => { setF((x) => ({ ...defaultFilters(type, TODAY), search: x.search })); setPage(1); }} /> : null}
					</View>
				</Card>

				<View style={{ marginTop: 12, flexDirection: "row", gap: 8 }}>
					<Button label="Share as CSV" icon="download" variant="ghost" size="sm" flex={1} loading={sharing} disabled={!data.rows.length || sharing} onPress={share} />
					<Button label={table ? "Show as cards" : "Show as table"} variant="ghost" size="sm" flex={1} onPress={() => setTable((v) => !v)} />
				</View>

				<View style={{ marginTop: 12, gap: 2 }}>
					<AppText size="sm" color="muted">{period} · {branchLabel ?? "All branches"} · {data.total} {data.total === 1 ? "record" : "records"}</AppText>
				</View>

				{tiles.length && data.rows.length ? (
					<View style={{ marginTop: 12 }}>
						<KpiGrid>{tiles.map((c) => <Half key={c.key}><Kpi label={titleCase(c.label)} value={show(c, data.totals![c.key])} /></Half>)}</KpiGrid>
					</View>
				) : null}

				<Card collapsible title={data.title} flush style={{ marginTop: 12 }}>
					{error && !current ? (
						<View style={{ padding: spacing.s4, gap: 10 }}><AppText color="danger">{error}</AppText><Button label="Retry" variant="ghost" size="sm" onPress={() => setAttempt((n) => n + 1)} /></View>
					) : loading && !(served?.type === typeKey) ? (
						<View style={{ padding: spacing.s4 }}><AppText color="muted" align="center">Loading the report…</AppText></View>
					) : data.rows.length && !table ? (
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
									{data.totals ? line("t", data.columns.map((c, i) => cell(c, data.totals![c.key], i, false, true, true)), true) : null}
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

			</Screen>

			<Sheet visible={pick} title="Choose report" onClose={() => setPick(false)}>
				{reportTypes.map((r) => <PickRow key={r.type} title={r.group ? r.group + " - " + r.label : r.label} on={r.type === typeKey} onPress={() => choose(r.type)} />)}
			</Sheet>
		</>
	);
}
