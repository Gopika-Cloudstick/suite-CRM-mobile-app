import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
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
import { FindRow, GroupHead, SearchFilter } from "@/common/components/ui/FindList";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { Pill } from "@/common/components/ui/Badge";
import type { ColorName } from "@/common/theme/tokens";
import { Kv } from "@/common/components/ui/Kv";
import { useAllBookings, useBranch, useCan, useInScope, useScope, useScopedGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, dshort, money, plural } from "@/common/utils/format";
import { STATUS } from "@/common/utils/status";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { AccessorySheet, blankMovementFilters, CategorySheet, GarmentFiltersSheet, MovementFiltersSheet, type MovementFilters } from "../components/InventorySheets";
import { GarmentFormSheet } from "../components/GarmentFormSheet";
import { GarmentThumb } from "../components/GarmentVisuals";
import { deleteAccessory, deleteCategory, setAccessoryActive, setCategoryActive } from "../store/inventorySlice";
import type { AccessoryItem, Category } from "../types/inventory.types";
import { daysUnused, GSTAT, lastRented, movementLabel, stockSummary } from "../utils/inventoryStats";

const HEADS = ["Avail.", "Booked", "Ready", "Deliv.", "Ret.", "Insp.", "Alt.", "Dmg.", "Retd."];

export default function InventoryPage() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const can = useCan();
	const scope = useScope();
	const branch = useBranch();
	const scoped = useScopedGarments();
	const inBranch = useInScope();
	const bookings = useAllBookings();
	const categories = useAppSelector((s) => s.inventory.categories);
	const accessories = useAppSelector((s) => s.inventory.accessories);
	const movements = useAppSelector((s) => s.inventory.movements);
	const allGarments = useAppSelector((s) => s.inventory.garments);
	const filters = useAppSelector((s) => s.inventory.filters);
	const branches = useAppSelector((s) => s.branches.branches);
	const [tab, setTab] = useState("garments");
	const swipe = useTabSwipe(["garments", "summary", "movements", "usage", "setup"], tab, setTab);
	const [status, setStatus] = useState("all");
	const [q, setQ] = useState("");
	const [mq, setMq] = useState("");
	const [mf, setMf] = useState<MovementFilters>(blankMovementFilters);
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
		const g = allGarments.find((x) => x.bc.toLowerCase() === q.trim().toLowerCase() && inBranch(x.branch));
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

	const usable = scoped.filter((g) => (removed ? true : g.active && g.status !== "retired") && (!sumBranch || g.branch === sumBranch));
	const byUse = (dir: 1 | -1) => usable.slice().sort((a, b) => dir * (a.rents - b.rents) || a.bc.localeCompare(b.bc)).slice(0, 10);
	const branchTotals = branches.filter((b) => inBranch(b.id) && (!sumBranch || b.id === sumBranch)).map((b) => {
		const own = usable.filter((g) => g.branch === b.id);
		const total = own.reduce((s, g) => s + g.rents, 0);
		return { id: b.id, name: b.name, count: own.length, total, avg: own.length ? total / own.length : 0 };
	});

	const catUse = (c: Category) => allGarments.filter((g) => g.cat === c.name).length;
	// Bookings and enquiries refer to a category by name, so one that is in use cannot be deleted; switch it off instead.
	const accInUse = (a: AccessoryItem) => bookings.some((b) => b.items.some((it) => it.acc.some((id) => allGarments.find((g) => g.id === it.gid)?.acc.some((x) => x.id === id && x.name === a.name && x.price === a.price))));

	const header = (
		<Segmented value={tab} onChange={setTab} options={[["garments", "Garments"], ["summary", "Stock"], ["movements", "Moves"], ["usage", "Usage"], ["setup", "Setup"]]} />
	);

	const branchChips = scope.all ? (
		<View style={{ marginBottom: 12 }}>
			<ChipRow value={sumBranch} onChange={setSumBranch} options={[["", "All branches"], ...branches.map((b) => [b.id, b.name] as [string, string])]} />
		</View>
	) : null;

	const garmentHeader = (
		<>
			{header}
			<SearchFilter value={q} onChange={setQ} placeholder="Search garment, code or brand" onFilter={() => setSheet("filter")} active={gfCount > 0 || status !== "all"} />
			{/^[A-Za-z]{2,}-\d+$/.test(q.trim()) && allGarments.some((x) => x.bc.toLowerCase() === q.trim().toLowerCase() && inBranch(x.branch)) ? (
				<View style={{ marginBottom: 12 }}><Button label={"Open " + q.trim().toUpperCase()} icon="scan" variant="tonal" block onPress={openByCode} /></View>
			) : null}
		</>
	);

	// Garments grouped under their status, in the order that matters first.
	const groupedRows = useMemo(() => {
		const out: { key: string; head?: string; n?: number; tone?: ColorName; first?: boolean; g?: (typeof rows)[number] }[] = [];
		GSTAT.forEach((st) => {
			const gr = rows.filter((g) => g.status === st);
			if (!gr.length) return;
			out.push({ key: "h-" + st, head: STATUS[st][0], n: gr.length, tone: STATUS[st][1], first: out.length === 0 });
			gr.forEach((g) => out.push({ key: g.id, g }));
		});
		return out;
	}, [rows]);

	const rowOf = (r: (typeof groupedRows)[number]) => {
		if (r.head) return <GroupHead title={r.head} count={r.n} tone={r.tone} first={r.first} />;
		const g = r.g!;
		return (
			<FindRow
				lead={<GarmentThumb image={g.image} hex={g.hex} size={36} />}
				title={g.name}
				sub={`${g.bc} · ${g.cat} · ${g.size || "-"}${g.active ? "" : " · Removed"}`}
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
					fab={mayChange ? { label: "Add stock", onPress: () => setSheet("stock") } : undefined}
					list={{ data: groupedRows, keyOf: (r) => r.key, joined: true, isHead: (r) => !!r.head, render: rowOf, empty: <Empty text="No garments found" /> }}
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
							<Card title={`By category (${plural(sum.byCategory.length, "category", "categories")}, ${plural(sum.total, "garment")})`}>
								{sum.byCategory.length ? (
									<ScrollView horizontal showsHorizontalScrollIndicator={false}>
										<View>
											<TableRow cells={["Category", "Avail.", "Out", "Attn.", "Dmg.", "Retd.", "Total"]} head />
											{sum.byCategory.map((r) => <TableRow key={r.name} cells={[r.name, r.available, r.out, r.attention, r.damaged, r.retired, r.total]} />)}
											<TableRow cells={["Total", sum.available, sum.out, sum.attention, sum.damaged, sum.retired, sum.total]} head />
										</View>
									</ScrollView>
								) : <AppText color="muted">No garments yet</AppText>}
							</Card>
							<Card title="Branch by status">
								<ScrollView horizontal showsHorizontalScrollIndicator={false}>
									<View>
										<TableRow cells={["Branch", ...HEADS, "Total"]} head />
										{stock.map((r) => <TableRow key={String(r[0])} cells={[...r, r.slice(1).reduce<number>((s, n) => s + Number(n), 0)]} />)}
										<TableRow cells={["Total", ...HEADS.map((_, i) => stock.reduce((s, r) => s + (r[i + 1] as number), 0)), stock.reduce((s, r) => s + r.slice(1).reduce<number>((t, n) => t + Number(n), 0), 0)]} head />
									</View>
								</ScrollView>
							</Card>
						</>
					) : null}

					{tab === "movements" ? (
						<>
							<View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
								<SearchBox flat value={mq} onChangeText={setMq} placeholder="Garment barcode or name" />
								<Button icon="filter" variant={mfCount ? "solid" : "ghost"} square accessibilityLabel={mfCount ? `Filters (${mfCount})` : "Filters"} onPress={() => setSheet("mfilter")} />
							</View>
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
						</>
					) : null}

					{tab === "usage" ? (
						<>
							{branchChips}
							<SwitchRow label="Include retired and removed garments" value={removed} onChange={setRemoved} />
							<UseCard title="Most rented" list={byUse(-1)} empty="No rentals yet" />
							<UseCard title="Least rented" list={byUse(1)} empty="No garments" />
							<Card title="Branch totals">
								{branchTotals.length ? branchTotals.map((b, i) => <Kv key={b.id} label={b.name} value={`${plural(b.count, "garment")} · ${plural(b.total, "rental")} · avg ${b.avg.toFixed(1)}`} last={i === branchTotals.length - 1} />) : <AppText color="muted">No data</AppText>}
							</Card>
						</>
					) : null}

					{tab === "setup" ? (
						<>
							<Card title="Categories" actions={mayChange ? <Button label="Add category" icon="plus" size="sm" variant="ghost" onPress={() => { setEditCat(null); setSheet("category"); }} /> : undefined}>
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
												<Button label={c.active ? "Deactivate" : "Activate"} size="sm" variant="ghost" flex={1} onPress={() => dispatch(setCategoryActive({ name: c.name, active: !c.active }))} />
												<Button label="Edit" size="sm" variant="ghost" flex={1} onPress={() => { setEditCat(c); setSheet("category"); }} />
												<Button label="Delete" size="sm" variant="danger" flex={1} onPress={() => (catUse(c) ? toast("This category is used by garments, deactivate it instead") : setDelCat(c))} />
											</View>
										) : null}
									</View>
								)) : <Empty text="No categories yet" />}
							</Card>
							<Card title="Accessories" actions={mayChange ? <Button label="Add accessory" icon="plus" size="sm" variant="ghost" onPress={() => { setEditAcc(null); setSheet("accessory"); }} /> : undefined}>
								{accessories.length ? accessories.map((a, i) => (
									<View key={a.id} style={{ paddingVertical: 10, borderBottomWidth: i === accessories.length - 1 ? 0 : 1, borderBottomColor: colors.border, gap: 8 }}>
										<View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
											<View style={{ flex: 1 }}>
												<AppText weight="bold">{a.name}</AppText>
												<AppText size="sm" color="muted">Rental price {money(a.price)}</AppText>
											</View>
											{a.active ? null : <Pill label="Inactive" color="statusRetired" />}
										</View>
										{mayChange ? (
											<View style={{ flexDirection: "row", gap: 8 }}>
												<Button label={a.active ? "Deactivate" : "Activate"} size="sm" variant="ghost" flex={1} onPress={() => dispatch(setAccessoryActive({ id: a.id, active: !a.active }))} />
												<Button label="Edit" size="sm" variant="ghost" flex={1} onPress={() => { setEditAcc(a); setSheet("accessory"); }} />
												<Button label="Delete" size="sm" variant="danger" flex={1} onPress={() => (accInUse(a) ? toast("This accessory is used on a booking, deactivate it instead") : setDelAcc(a))} />
											</View>
										) : null}
									</View>
								)) : <Empty text="No accessories yet" />}
							</Card>
							<Card title="Barcode">
								<Kv label="Prefix" value={branch.prefix} />
								<Kv label="Number length" value={(branch.barcodeDigits ?? 4) + " digits"} last />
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
			<ConfirmSheet visible={!!delCat} title="Delete category" text={`Delete the category ${delCat?.name ?? ""}? This cannot be undone.`} label="Delete" onClose={() => setDelCat(null)} onConfirm={() => { if (delCat) dispatch(deleteCategory(delCat.name)); setDelCat(null); toast("Category deleted"); }} />
			<ConfirmSheet visible={!!delAcc} title="Delete accessory" text={`Delete the accessory ${delAcc?.name ?? ""}? It is also removed from any garment that lists it. This cannot be undone.`} label="Delete" onClose={() => setDelAcc(null)} onConfirm={() => { if (delAcc) dispatch(deleteAccessory(delAcc.id)); setDelAcc(null); toast("Accessory deleted"); }} />
		</>
	);

	function UseCard({ title, list, empty }: { title: string; list: typeof usable; empty: string }) {
		return (
			<Card title={title}>
				{list.length ? list.map((g, i) => {
					const last = lastRented(g.id, bookings);
					return (
						<View key={g.id} style={{ paddingVertical: 10, borderBottomWidth: i === list.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
							<View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
								<View style={{ flex: 1 }}>
									<AppText weight="bold" numberOfLines={1}>{g.active ? g.name : g.name + " (removed)"}</AppText>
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
