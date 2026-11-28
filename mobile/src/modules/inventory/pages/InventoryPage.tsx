import { useState } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { ChipRow, Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { Kv } from "@/common/components/ui/Kv";
import { ListItem, Swatch } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { useBranch, useInScope, useScopedGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { money } from "@/common/utils/format";
import { STATUS } from "@/common/utils/status";
import { useAppSelector } from "@/store/hooks";
import { CategorySheet, GarmentFiltersSheet, StockInSheet } from "../components/InventorySheets";
import type { GarmentStatus } from "../types/inventory.types";

const GSTAT: GarmentStatus[] = ["available", "booked", "ready_to_deliver", "delivered", "returned", "inspection", "alteration", "damaged", "retired"];
const HEADS = ["Avail.", "Booked", "Ready", "Deliv.", "Ret.", "Insp.", "Alt.", "Dmg.", "Retd."];
const MOVES: [string, string, string][] = [
	["UCI-0031 Teal Bandhgala", "Transfer out · Indiranagar → Koramangala", "20 Nov"],
	["UCI-0012 Emerald Gown", "Returned · BK-1044", "15 Nov"],
	["UCI-0052 Grey Three-piece Suit", "Stock in · Purchase", "02 Feb"],
	["UCI-0040 Beige Kurta Set", "Marked damaged · BK-1039", "30 Oct"]
];

export default function InventoryPage() {
	const { colors } = useTheme();
	const branch = useBranch();
	const garments = useScopedGarments();
	const inBranch = useInScope();
	const categories = useAppSelector((s) => s.inventory.categories);
	const filters = useAppSelector((s) => s.inventory.filters);
	const branches = useAppSelector((s) => s.branches.branches);
	const [tab, setTab] = useState("garments");
	const [status, setStatus] = useState("all");
	const [q, setQ] = useState("");
	const [sheet, setSheet] = useState<"" | "filter" | "stock" | "category">("");
	const close = () => setSheet("");

	const rows = garments.filter((g) =>
		(status === "all" || g.status === status) &&
		(g.name + g.bc + g.brand).toLowerCase().includes(q.toLowerCase()) &&
		(!filters.size || g.size.toLowerCase().includes(filters.size.toLowerCase())) &&
		(!filters.color || g.color.toLowerCase().includes(filters.color.toLowerCase())) &&
		(!filters.cat || g.cat === filters.cat)
	);
	const stock = branches.filter((b) => inBranch(b.id)).map((b) => [b.name, ...GSTAT.map((s) => garments.filter((g) => g.branch === b.id && g.status === s).length)] as (string | number)[]);
	const sorted = (dir: 1 | -1, n: number) => garments.slice().sort((a, b) => dir * (a.rents - b.rents)).slice(0, n);

	const header = (
		<Segmented value={tab} onChange={setTab} options={[["garments", "Garments"], ["summary", "Stock"], ["movements", "Moves"], ["usage", "Usage"], ["setup", "Setup"]]} />
	);

	const garmentHeader = (
		<>
			{header}
			<View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
				<SearchBox flat value={q} onChangeText={setQ} placeholder="Name, barcode or brand" />
				<Button icon="filter" variant="ghost" square accessibilityLabel="Filters" onPress={() => setSheet("filter")} />
			</View>
			<View style={{ marginBottom: 12 }}>
				<ChipRow value={status} onChange={setStatus} options={[["all", "All"], ...GSTAT.map((k) => [k, STATUS[k][0]] as [string, string])]} />
			</View>
		</>
	);

	return (
		<>
			{tab === "garments" ? (
				<Screen
					title="Inventory"
					fab={{ label: "Stock in", onPress: () => setSheet("stock") }}
					list={{
						data: rows,
						keyOf: (g) => g.id,
						render: (g) => (
							<ListItem
								leading={<Swatch hex={g.hex} />}
								title={g.name}
								subtitle={g.bc}
								lines={[`${g.cat} · ${g.brand} · ${g.size} · ${g.color}`]}
								right={<><Badge status={g.status} /><AppText size="sm" weight="bold">{money(g.rent)}</AppText><AppText size="sm" color="muted">{g.rents} rentals</AppText></>}
								onPress={() => router.push({ pathname: "/garment/[id]", params: { id: g.id } })}
							/>
						),
						empty: <Empty text="No garments found" />
					}}
				>
					{garmentHeader}
				</Screen>
			) : (
				<Screen title="Inventory">
					{header}
					{tab === "summary" ? (
						<Card title="Stock summary by branch">
							<ScrollView horizontal showsHorizontalScrollIndicator={false}>
								<View>
									<TableRow cells={["Branch", ...HEADS]} head />
									{stock.map((r) => <TableRow key={String(r[0])} cells={r} />)}
									<TableRow cells={["Total", ...HEADS.map((_, i) => stock.reduce((s, r) => s + (r[i + 1] as number), 0))]} head />
								</View>
							</ScrollView>
						</Card>
					) : null}
					{tab === "movements" ? MOVES.map((m) => <ListItem key={m[0]} title={m[0]} subtitle={m[1]} right={<AppText size="sm" color="muted">{m[2]}</AppText>} />) : null}
					{tab === "usage" ? (
						<>
							<Card title="High-use garments">{sorted(-1, 5).map((g, i, a) => <Kv key={g.id} label={g.name} value={g.rents + " rentals"} last={i === a.length - 1} />)}</Card>
							<Card title="Low-use garments">{sorted(1, 4).map((g, i, a) => <Kv key={g.id} label={g.name} value={g.rents + " rentals"} last={i === a.length - 1} />)}</Card>
						</>
					) : null}
					{tab === "setup" ? (
						<>
							<Card title="Categories">
								{categories.map((c, i) => <Kv key={c} label={c} value={garments.filter((g) => g.cat === c).length + " garments"} last={i === categories.length - 1} />)}
								<View style={{ marginTop: 10 }}><Button label="New category" icon="plus" variant="ghost" block onPress={() => setSheet("category")} /></View>
							</Card>
							<Card title="Barcode">
								<Kv label="Prefix" value={branch.prefix} />
								<Kv label="Number length" value="4 digits" last />
							</Card>
						</>
					) : null}
				</Screen>
			)}
			<GarmentFiltersSheet visible={sheet === "filter"} onClose={close} />
			<StockInSheet visible={sheet === "stock"} onClose={close} />
			<CategorySheet visible={sheet === "category"} onClose={close} />
		</>
	);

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
