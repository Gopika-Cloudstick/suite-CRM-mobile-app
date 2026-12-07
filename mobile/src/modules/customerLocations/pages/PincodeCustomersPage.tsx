import { useMemo, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { exportQuery } from "@/common/api/exporter";
import { fetchPincodeCustomers, LOCATION_PATH } from "@/common/api/customerLocations";
import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Empty } from "@/common/components/ui/Empty";
import { ExportAction } from "@/common/components/ui/ExportAction";
import { Banner } from "@/common/components/ui/Feedback";
import { FindRow, SearchFilter } from "@/common/components/ui/FindList";
import { useScope } from "@/common/hooks/useLookups";
import { dfmt } from "@/common/utils/format";
import { useAppSelector } from "@/store/hooks";
import { LocationFilterSheet, locationFilterCount, noLocationSheet, type LocationSheetValue } from "../components/LocationFilterSheet";
import { useDebounced } from "../hooks/useDebounced";
import { usePagedList } from "../hooks/usePagedList";
import type { LocationCustomer } from "../types/location.types";

const PAGE = 20;

type Item = { kind: "row"; row: LocationCustomer } | { kind: "more" };

// The customers living in one pincode. The branch and registration dates chosen on the analytics page carry over (and can be changed here).
export default function PincodeCustomersPage() {
	const p = useLocalSearchParams<{ pincode: string; branch_id?: string; from_date?: string; to_date?: string }>();
	const pincode = String(p.pincode ?? "");
	const branches = useAppSelector((s) => s.branches.branches);
	const [search, setSearch] = useState("");
	const [sheet, setSheet] = useState(false);
	const [opts, setOpts] = useState<LocationSheetValue>({ ...noLocationSheet, branch_id: p.branch_id ?? "", from_date: p.from_date ?? "", to_date: p.to_date ?? "" });
	const q = useDebounced(search.trim());
	// The branch the app is working in (a branch user, or a super admin who switched to one) always applies, as on the website.
	const scope = useScope();
	const branchId = scope.all ? opts.branch_id : scope.branchId;
	const filters = useMemo(() => ({ search: q, branch_id: branchId, from_date: opts.from_date, to_date: opts.to_date }), [q, branchId, opts.from_date, opts.to_date]);
	const filterCount = locationFilterCount(opts, "");
	const [tick, setTick] = useState(0);

	const list = usePagedList<LocationCustomer>(JSON.stringify([pincode, filters, tick]), (page) => fetchPincodeCustomers(pincode, filters, page, PAGE), PAGE);
	const branchName = branches.find((b) => b.id === branchId)?.name ?? branchId;
	const describe = [branchId && "Branch: " + branchName, opts.from_date && "From " + opts.from_date, opts.to_date && "To " + opts.to_date, q && "Search: " + q].filter(Boolean).join(", ");
	const items: Item[] = [...list.rows.map((row): Item => ({ kind: "row", row })), ...(list.hasMore ? [{ kind: "more" } as Item] : [])];
	const firstLoad = list.loading && !list.rows.length;

	return (
		<>
			<Screen
				title={`Pincode ${pincode}`}
				onRefresh={() => setTick((t) => t + 1)}
				right={<ExportAction path={`${LOCATION_PATH}/${encodeURIComponent(pincode)}/customers`} name={`customers-${pincode}`} title={`Download customers in ${pincode}`} query={exportQuery({ search: q, branch_id: branchId, from_date: opts.from_date, to_date: opts.to_date, filters: describe })} />}
				list={{
					data: items,
					keyOf: (i) => (i.kind === "row" ? String(i.row.id) : "more"),
					joined: true,
					isHead: (i) => i.kind === "more",
					render: (i) => i.kind === "more" ? (
						<View style={{ marginTop: 12 }}><Button label="Load more" variant="ghost" block loading={list.loadingMore} onPress={list.more} /></View>
					) : (
						<FindRow
							name={i.row.name}
							title={i.row.name}
							sub={<AppText size="sm" color="muted" numberOfLines={1}>{[i.row.customer_code, i.row.phone, i.row.city].filter(Boolean).join(" · ")}</AppText>}
							valueSub={i.row.created_at ? dfmt(i.row.created_at.slice(0, 10)) : undefined}
							onPress={() => router.push({ pathname: "/customer/[id]", params: { id: String(i.row.id) } })}
						/>
					),
					empty: firstLoad ? <Empty text="Loading..." /> : list.error ? null : <Empty title={q ? "No customers match this search" : "No customers in this pincode"} text={q ? "Try another name, phone, email or customer ID." : "There are no customers with this pincode under the current filters."} />
				}}
			>
				<AppText color="muted" style={{ marginBottom: 10 }}>{list.total === null ? " " : `Total customers: ${list.total.toLocaleString("en-IN")}`}</AppText>
				<SearchFilter value={search} onChange={setSearch} placeholder="Name, phone, email or customer ID" onFilter={() => setSheet(true)} active={filterCount > 0} />
				{list.error ? <Banner color="danger" title="Could not load the customers" text={list.error} action={<Button label="Retry" size="sm" variant="ghost" onPress={list.retry} />} /> : null}
			</Screen>
			<LocationFilterSheet visible={sheet} value={opts} onClose={() => setSheet(false)} onApply={setOpts} />
		</>
	);
}
