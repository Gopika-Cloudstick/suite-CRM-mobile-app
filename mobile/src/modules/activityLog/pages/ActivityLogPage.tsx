import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { fetchActivity, fetchActivityOptions } from "@/common/api/activityLog";
import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Empty } from "@/common/components/ui/Empty";
import { Banner } from "@/common/components/ui/Feedback";
import { FindRow, SearchFilter } from "@/common/components/ui/FindList";
import { dfmt, tfmt, titleCase } from "@/common/utils/format";
import { useDebounced } from "@/modules/customerLocations/hooks/useDebounced";
import { usePagedList } from "@/modules/customerLocations/hooks/usePagedList";
import { ActivityFilterSheet, activityFilterCount, noActivitySheet, type ActivitySheetValue } from "../components/ActivityFilterSheet";
import type { ActivityFilters, ActivityOptions, ActivityRow } from "../types/activity.types";

const PAGE = 20;

// "2026-12-09T14:13:59Z" -> "09 Dec 2026, 02:13 PM" in the phone's own time zone (the server sends UTC).
function when(iso: string) {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return dfmt(iso.slice(0, 10));
	const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
	return dfmt(day) + ", " + tfmt(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`);
}

const section = (r: ActivityRow) => titleCase(r.entity) + (r.entityId ? " #" + r.entityId : "");

// Who changed what, and when, across the whole system, newest first (the website's Activity log).
export default function ActivityLogPage() {
	const [search, setSearch] = useState("");
	const [opts, setOpts] = useState<ActivitySheetValue>(noActivitySheet);
	const [sheet, setSheet] = useState(false);
	const [tick, setTick] = useState(0);
	const [choices, setChoices] = useState<ActivityOptions>({ entities: [], actions: [] });
	const q = useDebounced(search);
	const filters: ActivityFilters = useMemo(() => ({ search: q, ...opts }), [q, opts]);
	const count = activityFilterCount(opts);
	const filtered = count > 0 || !!q.trim();

	// The filter lists are best-effort: without them the page still works, only the pickers stay empty.
	useEffect(() => {
		let live = true;
		fetchActivityOptions().then((o) => { if (live) setChoices(o); }).catch(() => undefined);
		return () => { live = false; };
	}, [tick]);

	const list = usePagedList<ActivityRow>(JSON.stringify([filters, tick]), (page) => fetchActivity(filters, page, PAGE), PAGE);
	const firstLoad = list.loading && !list.rows.length;
	const reload = () => setTick((t) => t + 1);

	type Item = { kind: "row"; row: ActivityRow } | { kind: "more" };
	const items: Item[] = [...list.rows.map((row): Item => ({ kind: "row", row })), ...(list.hasMore ? [{ kind: "more" } as Item] : [])];

	return (
		<>
			<Screen
				title="Activity Log"
				onRefresh={reload}
				list={{
					data: items,
					keyOf: (i) => (i.kind === "row" ? String(i.row.id) : "more"),
					joined: true,
					isHead: (i) => i.kind === "more",
					render: (i) => i.kind === "more" ? (
						<View style={{ marginTop: 12 }}><Button label="Load more" variant="ghost" block loading={list.loadingMore} onPress={list.more} /></View>
					) : (
						<FindRow
							icon="clock"
							title={i.row.description || titleCase(i.row.action)}
							titleLines={4}
							sub={<AppText size="sm" color="muted" numberOfLines={2}>{`${i.row.staffName || "System"} · ${section(i.row)} · ${titleCase(i.row.action)}`}</AppText>}
							valueSub={when(i.row.createdAt)}
						/>
					),
					empty: firstLoad ? <Empty text="Loading..." /> : list.error ? null : <Empty title="No activity found" text={filtered ? "Try clearing the filters." : "Changes made in the app will appear here."} />
				}}
			>
				<SearchFilter value={search} onChange={setSearch} placeholder="Search details or staff name" onFilter={() => setSheet(true)} active={count > 0} />
				{list.error ? <Banner color="danger" title="Could not load the activity" text={list.error} action={<Button label="Retry" size="sm" variant="ghost" onPress={list.retry} />} /> : null}
			</Screen>
			<ActivityFilterSheet visible={sheet} value={opts} choices={choices} onClose={() => setSheet(false)} onApply={setOpts} />
		</>
	);
}
