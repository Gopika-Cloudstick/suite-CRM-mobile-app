import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { exportQuery } from "@/common/api/exporter";
import { fetchLocationSummary, fetchPincodeDistribution, LOCATION_PATH } from "@/common/api/customerLocations";
import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { ExportAction } from "@/common/components/ui/ExportAction";
import { Banner } from "@/common/components/ui/Feedback";
import { FindRow, SearchFilter } from "@/common/components/ui/FindList";
import { Half, Kpi, KpiGrid } from "@/common/components/ui/Rows";
import { useScope } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius } from "@/common/theme/tokens";
import { useAppSelector } from "@/store/hooks";
import { LocationFilterSheet, locationFilterCount, noLocationSheet, type LocationSheetValue } from "../components/LocationFilterSheet";
import { useDebounced } from "../hooks/useDebounced";
import { useLoaded, usePagedList } from "../hooks/usePagedList";
import type { LocationFilters, LocationSummary, PincodeRow } from "../types/location.types";

const PAGE = 20;
const CHART_ROWS = 15;
const num = (x: number) => x.toLocaleString("en-IN");
const people = (x: number) => num(x) + (x === 1 ? " customer" : " customers");

type Item = { kind: "row"; row: PincodeRow } | { kind: "more" };

// Customer Location Analytics, as on the website: where the customers live, grouped by the pincode on their record.
// Tapping a pincode lists its customers.
export default function CustomerLocationsPage() {
	const { colors } = useTheme();
	const branches = useAppSelector((s) => s.branches.branches);
	const [search, setSearch] = useState("");
	const [sheet, setSheet] = useState(false);
	const [opts, setOpts] = useState<LocationSheetValue>(noLocationSheet);
	const [tick, setTick] = useState(0);
	const q = useDebounced(search);
	// As on the website, the branch the app is working in applies to this page: a branch user, or a super admin who switched to one
	// branch, sees that branch only. Only "All branches" leaves the Branch filter in the sheet in charge.
	const scope = useScope();
	const branchId = scope.all ? opts.branch_id : scope.branchId;
	const filters: LocationFilters = useMemo(() => ({ search: q, branch_id: branchId, from_date: opts.from_date, to_date: opts.to_date }), [q, branchId, opts.from_date, opts.to_date]);
	const filterCount = locationFilterCount(opts, "");
	const filtered = filterCount > 0 || !!q;

	const { data: summary, error: summaryError } = useLoaded<LocationSummary>(JSON.stringify(filters), () => fetchLocationSummary(filters), tick);

	const list = usePagedList<PincodeRow>(JSON.stringify([filters, opts.sort, tick]), (page) => fetchPincodeDistribution(filters, opts.sort, page, PAGE), PAGE);
	const top = list.rows.slice(0, CHART_ROWS);
	const max = Math.max(1, ...top.map((r) => r.total_customers));
	const open = (pincode: string) => router.push({ pathname: "/customer-locations/[pincode]", params: { pincode, branch_id: branchId, from_date: opts.from_date, to_date: opts.to_date } });
	const branchName = branches.find((b) => b.id === branchId)?.name ?? branchId;
	const describe = [q && "Pincode starts with " + q, branchId && "Branch: " + branchName, opts.from_date && "From " + opts.from_date, opts.to_date && "To " + opts.to_date].filter(Boolean).join(", ");
	const reload = () => setTick((t) => t + 1);

	const items: Item[] = [...list.rows.map((row): Item => ({ kind: "row", row })), ...(list.hasMore ? [{ kind: "more" } as Item] : [])];
	const firstLoad = list.loading && !list.rows.length;

	return (
		<>
			<Screen
				title="Customer Locations"
				onRefresh={reload}
				right={<ExportAction path={`${LOCATION_PATH}/report`} name="customer-locations" title="Download customer locations" query={exportQuery({ report: opts.report, search: q, branch_id: branchId, from_date: opts.from_date, to_date: opts.to_date, sort: opts.sort, filters: describe })} />}
				list={{
					data: items,
					keyOf: (i) => (i.kind === "row" ? i.row.pincode : "more"),
					joined: true,
					isHead: (i) => i.kind === "more",
					render: (i) => i.kind === "more" ? (
						<View style={{ marginTop: 12 }}><Button label="Load more" variant="ghost" block loading={list.loadingMore} onPress={list.more} /></View>
					) : (
						<FindRow
							icon="pin"
							title={i.row.pincode}
							sub={<AppText size="sm" color="muted">{people(i.row.total_customers)}</AppText>}
							value={num(i.row.total_customers)}
							onPress={() => open(i.row.pincode)}
						/>
					),
					empty: firstLoad ? <Empty text="Loading..." /> : list.error ? null : <Empty title={filtered ? "No pincodes match these filters" : "No pincode data yet"} text={filtered ? "Try clearing the filters." : "Pincodes appear here as customers are added or edited with a pincode."} />
				}}
			>
				<SearchFilter value={search} onChange={(v) => setSearch(v.replace(/\D/g, "").slice(0, 6))} placeholder="Search pincode" onFilter={() => setSheet(true)} active={filterCount > 0} />

				{summaryError ? <Banner color="danger" title="Could not load the summary" text={summaryError} action={<Button label="Retry" size="sm" variant="ghost" onPress={reload} />} /> : null}
				{list.error ? <Banner color="danger" title="Could not load the pincodes" text={list.error} action={<Button label="Retry" size="sm" variant="ghost" onPress={list.retry} />} /> : null}

				{summary ? (
					<>
						<KpiGrid>
							<Half><Kpi label="Total customers" value={num(summary.total_customers)} hint={(filtered ? `of ${num(summary.overall_total)} overall (filters applied)` : "") + (summary.without_pincode > 0 ? `${filtered ? " · " : ""}${num(Math.max(0, summary.total_customers - summary.without_pincode))} with a pincode, ${num(summary.without_pincode)} without` : "") || undefined} /></Half>
							<Half><Kpi label="Unique pincodes" value={num(summary.unique_pincodes)} /></Half>
							<Half><Kpi label="Highest location" value={summary.highest ? summary.highest.pincode : "-"} hint={summary.highest ? people(summary.highest.total_customers) : "No data"} color="success" /></Half>
							<Half><Kpi label="Lowest location" value={summary.lowest ? summary.lowest.pincode : "-"} hint={summary.lowest ? people(summary.lowest.total_customers) : "No data"} color="warning" /></Half>
						</KpiGrid>
						{summary.without_pincode > 0 ? <AppText size="xs" color="muted" style={{ marginTop: 8 }}>{num(summary.without_pincode)} customers have no pincode yet (added before the pincode field). Edit them to add one; they are counted in Total customers but not in any pincode.</AppText> : null}
					</>
				) : null}

				{top.length ? (
					<Card collapsible title="Customers by pincode" style={{ marginTop: 16 }}>
						<AppText size="sm" color="muted" style={{ marginBottom: 8 }}>{opts.sort === "asc" ? "Fewest" : "Most"} customers first, up to {CHART_ROWS} pincodes. Tap a bar to see its customers.</AppText>
						{top.map((r) => (
							<Pressable key={r.pincode} accessibilityRole="button" accessibilityLabel={`${r.pincode}, ${people(r.total_customers)}`} onPress={() => open(r.pincode)} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 }}>
								<AppText size="sm" mono style={{ width: 58 }}>{r.pincode}</AppText>
								<View style={{ flex: 1, height: 12, borderRadius: radius.pill, backgroundColor: colors.surface2, overflow: "hidden" }}>
									<View style={{ width: `${Math.max(2, (r.total_customers / max) * 100)}%`, height: 12, borderRadius: radius.pill, backgroundColor: colors.primary }} />
								</View>
								<AppText size="sm" weight="bold" style={{ minWidth: 34, textAlign: "right" }}>{num(r.total_customers)}</AppText>
							</Pressable>
						))}
					</Card>
				) : null}

				{list.rows.length ? <AppText size="xl" weight="bold" style={{ marginTop: 20, marginBottom: 10 }}>Pincode distribution</AppText> : null}
			</Screen>
			<LocationFilterSheet visible={sheet} value={opts} pincodeList onClose={() => setSheet(false)} onApply={setOpts} />
		</>
	);
}
