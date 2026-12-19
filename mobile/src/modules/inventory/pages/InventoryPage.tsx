import { useMemo, useState } from "react";
import { Image } from "expo-image";
import { categoryIds } from "@/common/api/mappers";
import { exportQuery } from "@/common/api/exporter";
import { ExportAction } from "@/common/components/ui/ExportAction";
import { inventoryFilters } from "@/common/utils/exportFilters";
import { Pressable, View } from "react-native";
import { TableScroll } from "@/common/components/ui/TableScroll";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { useTabSwipe } from "@/common/hooks/useTabSwipe";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { ChipRow, Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { SwitchRow } from "@/common/components/ui/Fields";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { Half, Kpi, KpiGrid, ListItem } from "@/common/components/ui/Rows";
import { FindRow, SearchFilter } from "@/common/components/ui/FindList";
import { Pill } from "@/common/components/ui/Badge";
import { Kv } from "@/common/components/ui/Kv";
import { useAllBookings, useCan, useCategoryAccess, useInScope, useScope, useScopedAccessories, useScopedGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, dshort, money, plural } from "@/common/utils/format";
import { STATUS } from "@/common/utils/status";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import { AccessorySheet, blankMovementFilters, CategorySheet, GarmentFiltersSheet, MovementFiltersSheet, type MovementFilters } from "../components/InventorySheets";
import { GarmentFormSheet } from "../components/GarmentFormSheet";
import { GarmentThumb } from "../components/GarmentVisuals";
import { accessoryActiveOnServer, accessoryDeleteOnServer, categoryActiveOnServer, categoryDeleteOnServer } from "@/common/api/writes";
import type { AccessoryItem, Category } from "../types/inventory.types";
import { daysUnused, GSTAT, lastRented, movementLabel, stockSummary } from "../utils/inventoryStats";

// Column widths of the movements table, also the table's total width.
const MOVE_WIDTHS = [96, 56, 190, 130, 100, 100, 120, 100, 180];
const HEADS = ["Avail.", "Booked", "Ready", "Deliv.", "Ret.", "Insp.", "Alt.", "Dmg.", "Retd."];

export default function InventoryPage() {
	const { colors } = useTheme();
	const can = useCan();
	const scope = useScope();
	const scoped = useScopedGarments();
	const inBranch = useInScope();
	const bookings = useAllBookings();
	const categories = useAppSelector((s) => s.inventory.categories);
	// Every branch keeps its own accessories: a branch user sees theirs, a super admin the branch picked (or all, each marked with its branch).
	const accessories = useScopedAccessories();
	const movements = useAppSelector((s) => s.inventory.movements);
	const allGarments = useAppSelector((s) => s.inventory.garments);
	const filters = useAppSelector((s) => s.inventory.filters);
	const branches = useAppSelector((s) => s.branches.branches);
	// The Setup tab (categories and accessories) is for roles that have Inventory access; a role without it (the sales team) never gets it.
	const seeSetup = useCategoryAccess();
	const [picked, setTab] = useState("garments");
	const tab = picked === "setup" && !seeSetup ? "garments" : picked;
	const swipe = useTabSwipe(seeSetup ? ["garments", "summary", "movements", "usage", "setup"] : ["garments", "summary", "movements", "usage"], tab, setTab);
	const [status, setStatus] = useState("all");
	const [q, setQ] = useState("");
	const [mq, setMq] = useState("");
	const [mf, setMf] = useState<MovementFilters>(blankMovementFilters);
	const [moveTable, setMoveTable] = useState(false);
	const [sheet, setSheet] = useState<"" | "filter" | "stock" | "category" | "accessory" | "mfilter">("");
	const [editCat, setEditCat] = useState<Category | null>(null);
	const [editAcc, setEditAcc] = useState<AccessoryItem | null>(null);
	const [delCat, setDelCat] = useState<Category | null>(null);
	const [delAcc, setDelAcc] = useState<AccessoryItem | null>(null);
	const [removed, setRemoved] = useState(false);
	const [sumBranch, setSumBranch] = useState("");
	const close = () => setSheet("");
	const mayChange = can("Inventory", "change");

	// The filter sheet may pick a branch (a super admin working across branches).
	const garments = useMemo(() => (filters.branch ? scoped.filter((g) => g.branch === filters.branch) : scoped), [scoped, filters.branch]);
	const needle = q.trim().toLowerCase();
	// Everything but the category and status chips: those show how many there are, so they count within this.
	const base = garments.filter((g) =>
		(!needle || (g.name + " " + g.bc + " " + g.brand).toLowerCase().includes(needle)) &&
		(!filters.size || g.size.toLowerCase().includes(filters.size.toLowerCase())) &&
		(!filters.color || g.color.toLowerCase().includes(filters.color.toLowerCase())) &&
		(!filters.cat || g.cat === filters.cat)
	);
	const rows = base.filter((g) => (status === "all" || g.status === status));

	// A barcode typed or scanned opens that garment straight away.
	const openByCode = () => {
		const g = allGarments.find((x) => x.active && x.bc.toLowerCase() === q.trim().toLowerCase() && inBranch(x.branch));
		if (g) router.push({ pathname: "/garment/[id]", params: { id: g.id } });
	};

	const sum = useMemo(() => stockSummary(scoped.filter((g) => !sumBranch || g.branch === sumBranch)), [scoped, sumBranch]);
	const stock = branches.filter((b) => inBranch(b.id) && (!sumBranch || b.id === sumBranch)).map((b) => [b.name, ...GSTAT.map((s) => scoped.filter((g) => g.active && g.branch === b.id && g.status === s).length)] as (string | number)[]);

	const nameOf = (id: string) => branches.find((b) => b.id === id)?.name ?? "-";
	const gOf = (id: string) => allGarments.find((g) => g.id === id);
	const moves = movements
		.filter((m) => inBranch(m.branch) && (!mf.branch || m.branch === mf.branch) && (!mf.type || m.type === mf.type) && (!mf.from || m.at.slice(0, 10) >= mf.from) && (!mf.to || m.at.slice(0, 10) <= mf.to))
		.filter((m) => { const g = gOf(m.gid); const n = mq.trim().toLowerCase(); return !n || (g ? (g.bc + " " + g.name).toLowerCase().includes(n) : false); })
		.slice()
		.sort((a, b) => b.at.localeCompare(a.at) || Number(b.id.slice(1)) - Number(a.id.slice(1)));
	const mfCount = [mf.type, mf.branch, mf.from, mf.to].filter(Boolean).length;
	const gfCount = [filters.size, filters.color, filters.cat, filters.branch].filter(Boolean).length;

	const usable = scoped.filter((g) => (removed || g.status !== "retired") && (!sumBranch || g.branch === sumBranch));
	const byUse = (dir: 1 | -1) => usable.filter((g) => dir === 1 || g.rents > 0).sort((a, b) => dir * (a.rents - b.rents) || a.bc.localeCompare(b.bc)).slice(0, 10);
	const branchTotals = branches.filter((b) => inBranch(b.id) && (!sumBranch || b.id === sumBranch)).map((b) => {
		const own = usable.filter((g) => g.branch === b.id);
		const total = own.reduce((s, g) => s + g.rents, 0);
		return { id: b.id, name: b.name, count: own.length, total, avg: own.length ? total / own.length : 0 };
	});

	const catUse = (c: Category) => allGarments.filter((g) => g.cat === c.name).length;
	// Bookings and enquiries refer to a category by name, so one that is in use cannot be deleted; switch it off instead.
	const accInUse = (a: AccessoryItem) => bookings.some((b) => b.items.some((it) => it.acc.includes(a.id)));

	const header = (
		<Segmented value={tab} onChange={setTab} options={[["garments", "Garments"], ["summary", "Stock"], ["movements", "Moves"], ["usage", "Usage"], ...(seeSetup ? [["setup", "Setup"] as [string, string]] : [])]} />
	);

	const branchChips = scope.all ? (
		<View style={{ marginBottom: 12 }}>
			<ChipRow value={sumBranch} onChange={setSumBranch} options={[["", "All branches"], ...branches.map((b) => [b.id, b.name] as [string, string])]} />
		</View>
	) : null;

	const garmentHeader = (
		<>
			{header}
			<SearchFilter value={q} onChange={setQ} placeholder="Garment, code or brand" onFilter={() => setSheet("filter")} active={gfCount > 0 || status !== "all"} />
			{/^[A-Za-z]{2,}-\d+$/.test(q.trim()) && allGarments.some((x) => x.bc.toLowerCase() === q.trim().toLowerCase() && inBranch(x.branch)) ? (
				<View style={{ marginBottom: 12 }}><Button label={"Open " + q.trim().toUpperCase()} icon="scan" variant="tonal" block onPress={openByCode} /></View>
			) : null}
		</>
	);

	// Every garment in one plain list (no status sections), so nothing looks pre-filtered; each row carries its own status.
	// The status, category, size, colour and branch filters are optional and only narrow this list when chosen.
	const listRows = useMemo(() => rows.slice().sort((a, b) => a.name.localeCompare(b.name) || a.bc.localeCompare(b.bc)), [rows]);

	const rowOf = (g: (typeof rows)[number]) => {
		return (
			<FindRow
				lead={<GarmentThumb image={g.shown} hex={g.hex} size={36} />}
				title={g.name}
				sub={
					<View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
						<Pill label={STATUS[g.status]?.[0] ?? g.status} color={STATUS[g.status]?.[1] ?? "muted"} />
						<AppText size="sm" color="muted" numberOfLines={1} style={{ flex: 1 }}>{`${g.bc} · ${g.cat} · ${g.size || "-"}`}</AppText>
					</View>
				}
				value={money(g.rent)}
				valueSub={plural(g.rents, "rental")}
				onPress={() => router.push({ pathname: "/garment/[id]", params: { id: g.id } })}
			/>
		);
	};

	return (
		<>
			{tab === "garments" ? (
				<Screen swipe={swipe}
					title="Inventory"
					right={<ExportAction path="/garment" name="inventory" title="Download inventory" query={exportQuery({ search: q.trim(), status: status === "all" ? "" : status, branch_id: filters.branch, category_id: filters.cat ? categoryIds.get(filters.cat) : "", size: filters.size, color: filters.color, filters: inventoryFilters({ search: q.trim(), branch: branches.find((b) => b.id === filters.branch)?.name, category: filters.cat, status, size: filters.size, color: filters.color }) })} />}
					fab={mayChange ? { label: "Add stock", onPress: () => setSheet("stock") } : undefined}
					list={{ data: listRows, keyOf: (g) => g.id, joined: true, render: rowOf, empty: <Empty text="No garments found" /> }}
				>
					{garmentHeader}
				</Screen>
			) : (
				<Screen swipe={swipe} title="Inventory">
					{header}
					{tab === "summary" ? (
						<>
							{branchChips}
							<KpiGrid>
								<Half><Kpi label="Total garments" value={sum.total} hint="All statuses" /></Half>
								<Half><Kpi label="Available" value={sum.available} color="success" hint="Ready to rent" /></Half>
								<Half><Kpi label="Out on rent" value={sum.out} hint="Booked, ready or delivered" /></Half>
								<Half><Kpi label="Needs attention" value={sum.attention} color="warning" hint="Returned, inspection, alteration" /></Half>
								<Half><Kpi label="Damaged" value={sum.damaged} color="danger" hint="Marked as damaged" /></Half>
								<Half><Kpi label="Retired" value={sum.retired} hint="Removed from stock" /></Half>
							</KpiGrid>
							<Card collapsible title={`By category (${plural(sum.byCategory.length, "category", "categories")}, ${plural(sum.total, "garment")})`}>
								{sum.byCategory.length ? (
									<TableScroll>
										<View style={{ width: 110 + 56 * 6 }}>
											<TableRow cells={["Category", "Avail.", "Out", "Attn.", "Dmg.", "Retd.", "Total"]} head />
											{sum.byCategory.map((r) => <TableRow key={r.name} cells={[r.name, r.available, r.out, r.attention, r.damaged, r.retired, r.total]} />)}
											<TableRow cells={["Total", sum.available, sum.out, sum.attention, sum.damaged, sum.retired, sum.total]} head />
										</View>
									</TableScroll>
								) : <AppText color="muted">No garments yet</AppText>}
							</Card>
							<Card collapsible title="Branch by status">
								<TableScroll>
									<View style={{ width: 110 + 56 * (HEADS.length + 1) }}>
										<TableRow cells={["Branch", ...HEADS, "Total"]} head />
										{stock.map((r) => <TableRow key={String(r[0])} cells={[...r, r.slice(1).reduce<number>((s, n) => s + Number(n), 0)]} />)}
										<TableRow cells={["Total", ...HEADS.map((_, i) => stock.reduce((s, r) => s + (r[i + 1] as number), 0)), stock.reduce((s, r) => s + r.slice(1).reduce<number>((t, n) => t + Number(n), 0), 0)]} head />
									</View>
								</TableScroll>
							</Card>
						</>
					) : null}

					{tab === "movements" ? (
						<>
							<SearchFilter value={mq} onChange={setMq} placeholder="Barcode or name" onFilter={() => setSheet("mfilter")} active={mfCount > 0} />
							<View style={{ flexDirection: "row", justifyContent: "flex-end", marginBottom: 8 }}>
								<Button label={moveTable ? "Show as cards" : "Show as table"} variant="ghost" size="sm" onPress={() => setMoveTable((v) => !v)} />
							</View>
							{moveTable ? (
								<Card flush>
									{moves.length ? (
										<TableScroll>
											<View style={{ width: MOVE_WIDTHS.reduce((t, w) => t + w, 0) }}>
												<MoveRow head cells={["Date", "Time", "Garment", "Type", "From", "To", "Branch", "By", "Note"]} />
												{moves.map((m) => {
													const g = gOf(m.gid);
													const st = (x?: string) => (x ? STATUS[x]?.[0] ?? x : "-");
													return (
														<MoveRow
															key={m.id}
															cells={[dfmt(m.at.slice(0, 10)), m.at.slice(11), g ? `${g.bc} ${g.name}` : m.gid, movementLabel(m.type), st(m.from), st(m.to), nameOf(m.branch), m.by, m.note || "-"]}
															onPress={g ? () => router.push({ pathname: "/garment/[id]", params: { id: g.id } }) : undefined}
														/>
													);
												})}
											</View>
										</TableScroll>
									) : <View style={{ padding: 16 }}><Empty text="No movements found" /></View>}
								</Card>
							) : (
							<View style={{ gap: 12 }}>
								{moves.length ? moves.map((m) => {
									const g = gOf(m.gid);
									return (
										<ListItem
											key={m.id}
											title={g ? `${g.bc} ${g.name}` : m.gid}
											subtitle={movementLabel(m.type)}
											lines={[...(m.from || m.to ? [`${m.from ? STATUS[m.from]?.[0] ?? m.from : "-"} → ${m.to ? STATUS[m.to]?.[0] ?? m.to : "-"}`] : []), `${nameOf(m.branch)} · ${m.by}`, ...(m.note ? [m.note] : [])]}
											right={<><AppText size="sm" color="muted">{dshort(m.at.slice(0, 10))}</AppText><AppText size="xs" color="muted">{m.at.slice(11)}</AppText></>}
											onPress={g ? () => router.push({ pathname: "/garment/[id]", params: { id: g.id } }) : undefined}
										/>
									);
								}) : <Empty text="No movements found" />}
							</View>
							)}
						</>
					) : null}

					{tab === "usage" ? (
						<>
							{branchChips}
							<SwitchRow label="Include retired garments" value={removed} onChange={setRemoved} />
							<UseCard title="Most rented" list={byUse(-1)} empty="No rentals yet" />
							<UseCard title="Least rented" list={byUse(1)} empty="No garments" />
							<Card collapsible title="Branch totals">
								{branchTotals.length ? branchTotals.map((b, i) => <Kv key={b.id} label={b.name} value={`${plural(b.count, "garment")} · ${plural(b.total, "rental")} · avg ${b.avg.toFixed(1)}`} last={i === branchTotals.length - 1} />) : <AppText color="muted">No data</AppText>}
							</Card>
						</>
					) : null}

					{tab === "setup" ? (
						<>
							<Card collapsible title="Categories" actions={mayChange ? <Button label="Add category" icon="plus" size="sm" variant="ghost" onPress={() => { setEditCat(null); setSheet("category"); }} /> : undefined}>
								{categories.length ? categories.map((c, i) => (
									<View key={c.name} style={{ paddingVertical: 10, borderBottomWidth: i === categories.length - 1 ? 0 : 1, borderBottomColor: colors.border, gap: 8 }}>
										<View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
											<GarmentThumb image={c.image} hex={colors.muted} size={40} />
											<View style={{ flex: 1 }}>
												<AppText weight="bold">{c.name}</AppText>
												<AppText size="sm" color="muted">{plural(catUse(c), "garment")} · Garment</AppText>
											</View>
											{c.active ? null : <Pill label="Inactive" color="statusRetired" />}
										</View>
										{mayChange ? (
											<View style={{ flexDirection: "row", gap: 8 }}>
												<Button label={c.active ? "Deactivate" : "Activate"} size="sm" variant="ghost" flex={1} onPress={() => void categoryActiveOnServer(c.name, !c.active)} />
												<Button label="Edit" size="sm" variant="ghost" flex={1} onPress={() => { setEditCat(c); setSheet("category"); }} />
												<Button label="Delete" size="sm" variant="danger" flex={1} onPress={() => (catUse(c) ? toast("This category is used by garments, deactivate it instead") : setDelCat(c))} />
											</View>
										) : null}
									</View>
								)) : <Empty text="No categories yet" />}
							</Card>
							<Card collapsible title="Accessories" actions={mayChange ? <Button label="Add accessory" icon="plus" size="sm" variant="ghost" onPress={() => { setEditAcc(null); setSheet("accessory"); }} /> : undefined}>
								{accessories.length ? accessories.map((a, i) => (
									<View key={a.id} style={{ paddingVertical: 10, borderBottomWidth: i === accessories.length - 1 ? 0 : 1, borderBottomColor: colors.border, gap: 8 }}>
										<View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
											{a.image ? <Image source={{ uri: a.image }} style={{ width: 44, height: 44, borderRadius: 8 }} contentFit="cover" /> : null}
											<View style={{ flex: 1 }}>
												<AppText weight="bold">{a.name}</AppText>
												<AppText size="sm" color="muted">{scope.all && a.branch ? (branches.find((b) => b.id === a.branch)?.name ?? "Branch") + " · " : ""}Rental price {money(a.price)}{a.quantity != null ? ` · Qty ${a.quantity}${a.available != null && a.available !== a.quantity ? ` (${a.available} available)` : ""}` : ""}</AppText>
											</View>
											{a.active ? null : <Pill label="Inactive" color="statusRetired" />}
										</View>
										{mayChange ? (
											<View style={{ flexDirection: "row", gap: 8 }}>
												<Button label={a.active ? "Deactivate" : "Activate"} size="sm" variant="ghost" flex={1} onPress={() => void accessoryActiveOnServer(a.id, !a.active)} />
												<Button label="Edit" size="sm" variant="ghost" flex={1} onPress={() => { setEditAcc(a); setSheet("accessory"); }} />
												<Button label="Delete" size="sm" variant="danger" flex={1} onPress={() => (accInUse(a) ? toast("This accessory is used on a booking, deactivate it instead") : setDelAcc(a))} />
											</View>
										) : null}
									</View>
								)) : <Empty text="No accessories yet" />}
							</Card>
						</>
					) : null}
				</Screen>
			)}
			<GarmentFiltersSheet visible={sheet === "filter"} onClose={close} status={status} onStatus={setStatus} />
			<MovementFiltersSheet visible={sheet === "mfilter"} onClose={close} value={mf} onApply={setMf} />
			<GarmentFormSheet visible={sheet === "stock"} onClose={close} />
			<CategorySheet visible={sheet === "category"} category={editCat} onClose={close} />
			<AccessorySheet visible={sheet === "accessory"} accessory={editAcc} onClose={close} />
			<ConfirmSheet visible={!!delCat} title="Delete category" text={`Delete the category ${delCat?.name ?? ""}? This cannot be undone.`} label="Delete" onClose={() => setDelCat(null)} onConfirm={() => { if (delCat) void categoryDeleteOnServer(delCat.name); setDelCat(null); }} />
			<ConfirmSheet visible={!!delAcc} title="Delete accessory" text={`Delete the accessory ${delAcc?.name ?? ""}? It is also removed from any garment that lists it. This cannot be undone.`} label="Delete" onClose={() => setDelAcc(null)} onConfirm={() => { if (delAcc) void accessoryDeleteOnServer(delAcc.id); setDelAcc(null); }} />
		</>
	);

	function UseCard({ title, list, empty }: { title: string; list: typeof usable; empty: string }) {
		return (
			<Card collapsible title={title}>
				{list.length ? list.map((g, i) => {
					const last = lastRented(g.id, bookings);
					return (
						<View key={g.id} style={{ paddingVertical: 10, borderBottomWidth: i === list.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
							<View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
								<View style={{ flex: 1 }}>
									<AppText weight="bold" numberOfLines={1}>{g.name}</AppText>
									<AppText size="sm" color="muted" mono>{g.bc} · {nameOf(g.branch)}</AppText>
								</View>
								<AppText weight="bold">{plural(g.rents, "rental")}</AppText>
							</View>
							<AppText size="sm" color="muted">Last rented {last ? dfmt(last) : "-"} · {plural(daysUnused(g, bookings), "day")} unused</AppText>
						</View>
					);
				}) : <AppText color="muted">{empty}</AppText>}
			</Card>
		);
	}

	// One line of the movements table; the column widths are fixed so the header and every row line up.
	function MoveRow({ cells, head, onPress }: { cells: string[]; head?: boolean; onPress?: () => void }) {
		const widths = MOVE_WIDTHS;
		return (
			<Pressable disabled={!onPress} onPress={onPress} style={{ flexDirection: "row", backgroundColor: head ? colors.surface2 : "transparent", borderBottomWidth: 1, borderBottomColor: colors.border }}>
				{cells.map((c, i) => (
					<View key={i} style={{ width: widths[i], paddingVertical: 9, paddingHorizontal: 8 }}>
						<AppText size="sm" weight={head ? "bold" : "regular"} color={head ? "muted" : "text"} numberOfLines={head ? 1 : 2}>{c}</AppText>
					</View>
				))}
			</Pressable>
		);
	}

	function TableRow({ cells, head }: { cells: (string | number)[]; head?: boolean }) {
		return (
			<View style={{ flexDirection: "row", backgroundColor: head ? colors.surface2 : "transparent", borderBottomWidth: 1, borderBottomColor: colors.border }}>
				{cells.map((c, i) => (
					<View key={i} style={{ width: i === 0 ? 110 : 56, paddingVertical: 9, paddingHorizontal: 8 }}>
						<AppText size="sm" weight={head || i === 0 ? "bold" : "regular"} color={head ? "muted" : "text"}>{String(c)}</AppText>
					</View>
				))}
			</View>
		);
	}
}
