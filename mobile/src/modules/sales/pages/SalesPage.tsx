import { useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { useTabSwipe } from "@/common/hooks/useTabSwipe";
import { AppText } from "@/common/components/ui/AppText";
import { Badge, Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { ChipRow, Segmented, ToggleChip } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { Half, Kpi, KpiGrid, ListItem } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { useCan, useInScope, useScope } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, money, plural } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { GarmentThumb } from "@/modules/inventory/components/GarmentVisuals";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { ProductFormSheet } from "../components/ProductFormSheet";
import { blankSaleFilters, SaleCategorySheet, SaleFiltersSheet, type SaleFilters } from "../components/SaleSheets";
import { deleteSaleCategory, setSaleCategoryActive } from "../store/saleSlice";
import type { SaleCategory } from "../types/sale.types";
import { payLabel, saleCategories, saleTotal } from "../utils/saleMath";

export default function SalesPage() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const can = useCan();
	const scope = useScope();
	const inBranch = useInScope();
	const allSales = useAppSelector((s) => s.sales.sales);
	const allProducts = useAppSelector((s) => s.sales.products);
	const categories = useAppSelector((s) => s.sales.categories);
	const branches = useAppSelector((s) => s.branches.branches);
	const [tab, setTab] = useState("sales");
	const swipe = useTabSwipe(["sales", "products", "categories"], tab, setTab);
	const [q, setQ] = useState("");
	const [inStock, setInStock] = useState(false);
	const [cat, setCat] = useState("");
	const [branchSel, setBranchSel] = useState("");
	const [sf, setSf] = useState<SaleFilters>(blankSaleFilters);
	const [sheet, setSheet] = useState<"" | "product" | "filter" | "category">("");
	const [editCat, setEditCat] = useState<SaleCategory | null>(null);
	const [delCat, setDelCat] = useState<SaleCategory | null>(null);
	const mayChange = can("Sales", "change");
	const close = () => setSheet("");

	const nameOf = (id: string) => branches.find((b) => b.id === id)?.name ?? "-";
	const query = q.trim().toLowerCase();

	const sales = allSales.filter((s) => inBranch(s.branch));
	const saleRows = useMemo(
		() => sales.filter((s) =>
			(!query || (s.id + " " + s.cust + " " + (s.phone ?? "")).toLowerCase().includes(query)) &&
			(!sf.branch || s.branch === sf.branch) &&
			(!sf.staff || s.staff === sf.staff) &&
			(!sf.status || s.status === sf.status) &&
			(!sf.mode || (s.payments?.length ? s.payments.some((p) => p.mode.toLowerCase() === sf.mode) : s.mode.toLowerCase() === sf.mode) || (s.mode.toLowerCase() === sf.mode)) &&
			(!sf.from || s.date >= sf.from) &&
			(!sf.to || s.date <= sf.to) &&
			(!sf.cat || saleCategories(s, allProducts).includes(sf.cat))
		),
		[sales, query, sf, allProducts]
	);
	const done = saleRows.filter((s) => s.status === "completed");
	const cancelled = saleRows.filter((s) => s.status === "cancelled");
	const sfCount = Object.values(sf).filter(Boolean).length;

	const products = allProducts.filter((p) => inBranch(p.branch) && (!branchSel || p.branch === branchSel));
	const base = products.filter((p) => (!query || (p.name + " " + p.sku + " " + p.brand).toLowerCase().includes(query)) && (!inStock || p.stock > 0));
	const productRows = base.filter((p) => !cat || p.cat === cat);
	const catNames = [...new Set([...categories.filter((c) => c.active).map((c) => c.name), ...base.map((p) => p.cat)])].sort((a, b) => a.localeCompare(b));

	const header = (
		<>
			<Segmented value={tab} onChange={setTab} options={[["sales", "Sales"], ["products", "Products"], ["categories", "Categories"]]} />
			{tab === "sales" ? (
				<View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
					<SearchBox flat value={q} onChangeText={setQ} placeholder="Sale no., customer name or phone" />
					<Button icon="filter" variant={sfCount ? "solid" : "ghost"} square accessibilityLabel={sfCount ? `Filters (${sfCount})` : "Filters"} onPress={() => setSheet("filter")} />
				</View>
			) : <SearchBox value={q} onChangeText={setQ} placeholder="Name, SKU or brand" />}
		</>
	);

	const summary = (
		<View style={{ marginBottom: 12 }}>
			<KpiGrid>
				<Half><Kpi label="Total sales" value={saleRows.length} hint="Completed and cancelled" /></Half>
				<Half><Kpi label="Completed" value={done.length} color="success" hint={money(done.reduce((t, s) => t + saleTotal(s), 0)) + " in total"} /></Half>
				<Half><Kpi label="Cancelled" value={cancelled.length} color={cancelled.length ? "danger" : undefined} hint={money(cancelled.reduce((t, s) => t + saleTotal(s), 0)) + " not counted"} /></Half>
			</KpiGrid>
		</View>
	);

	return (
		<>
			{tab === "sales" ? (
				<Screen swipe={swipe}
					title="Sales"
					fab={mayChange ? { label: "New sale", onPress: () => router.push("/sale/new") } : undefined}
					list={{
						data: saleRows,
						joined: true,
						keyOf: (s) => s.id,
						render: (s) => {
							const cats = saleCategories(s, allProducts);
							return (
								<ListItem
									title={s.cust && s.cust !== "-" ? `${s.id} · ${s.cust}` : s.id}
									subtitle={`${dfmt(s.date)} · ${s.staff} · ${payLabel(s)}`}
									lines={[`${plural(s.items.reduce((n, i) => n + i[1], 0), "item")}${cats.length ? " · " + cats.join(", ") : ""}${scope.all ? " · " + nameOf(s.branch) : ""}`]}
									right={<><Badge status={s.status} /><AppText size="sm" weight="bold">{money(saleTotal(s))}</AppText></>}
									onPress={() => router.push({ pathname: "/sale/[id]", params: { id: s.id } })}
								/>
							);
						},
						empty: <Empty text="No sales found" />
					}}
				>
					{header}
					{summary}
				</Screen>
			) : tab === "products" ? (
				<Screen swipe={swipe}
					title="Sales"
					fab={mayChange ? { label: "Add product", onPress: () => setSheet("product") } : undefined}
					list={{
						data: productRows,
						joined: true,
						keyOf: (p) => p.id,
						render: (p) => (
							<ListItem
								leading={<GarmentThumb image={p.image} hex={colors.muted} />}
								title={p.name}
								subtitle={`${p.sku} · ${p.cat}`}
								lines={[[p.brand, p.size && "Size " + p.size, p.color].filter(Boolean).join(" · ") || "-", nameOf(p.branch)]}
								right={<>{p.active ? null : <Pill label="Inactive" color="statusRetired" />}<AppText weight="bold">{money(p.price)}</AppText><AppText size="sm" color={p.stock ? "muted" : "danger"}>{p.stock ? p.stock + " in stock" : "Out of stock"}</AppText></>}
								onPress={() => router.push({ pathname: "/product/[id]", params: { id: p.id } })}
							/>
						),
						empty: <Empty text="No products found" />
					}}
				>
					{header}
					{scope.all ? <View style={{ marginBottom: 4 }}><ChipRow value={branchSel} onChange={setBranchSel} options={[["", "All branches"], ...branches.map((b) => [b.id, b.name] as [string, string])]} /></View> : null}
					<View style={{ marginBottom: 4 }}>
						<ChipRow value={cat} onChange={(k) => setCat(k === cat ? "" : k)} options={[["", "All", base.length], ...catNames.map((n) => [n, n, base.filter((p) => p.cat === n).length] as [string, string, number])]} />
					</View>
					<View style={{ marginBottom: 8 }}><ToggleChip label="In stock only" on={inStock} onPress={() => setInStock((v) => !v)} /></View>
				</Screen>
			) : (
				<Screen swipe={swipe} title="Sales">
					{header}
					<Card title="Categories" actions={mayChange ? <Button label="Add category" icon="plus" size="sm" variant="ghost" onPress={() => { setEditCat(null); setSheet("category"); }} /> : undefined}>
						{categories.length ? categories.map((c, i) => {
							const used = allProducts.filter((p) => p.cat === c.name).length;
							return (
								<View key={c.name} style={{ paddingVertical: 10, borderBottomWidth: i === categories.length - 1 ? 0 : 1, borderBottomColor: colors.border, gap: 8 }}>
									<View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
										<GarmentThumb image={c.image} hex={colors.muted} size={40} />
										<View style={{ flex: 1 }}>
											<AppText weight="bold">{c.name}</AppText>
											<AppText size="sm" color="muted">{plural(used, "product")} · Sale</AppText>
										</View>
										{c.active ? null : <Pill label="Inactive" color="statusRetired" />}
									</View>
									{mayChange ? (
										<View style={{ flexDirection: "row", gap: 8 }}>
											<Button label={c.active ? "Deactivate" : "Activate"} size="sm" variant="ghost" flex={1} onPress={() => dispatch(setSaleCategoryActive({ name: c.name, active: !c.active }))} />
											<Button label="Edit" size="sm" variant="ghost" flex={1} onPress={() => { setEditCat(c); setSheet("category"); }} />
											<Button label="Delete" size="sm" variant="danger" flex={1} onPress={() => (used ? toast("This category is used by products, deactivate it instead") : setDelCat(c))} />
										</View>
									) : null}
								</View>
							);
						}) : <Empty text="No categories yet" />}
					</Card>
				</Screen>
			)}
			<SaleFiltersSheet visible={sheet === "filter"} onClose={close} value={sf} onApply={setSf} />
			<ProductFormSheet visible={sheet === "product"} onClose={close} />
			<SaleCategorySheet visible={sheet === "category"} category={editCat} onClose={close} />
			<ConfirmSheet visible={!!delCat} title="Delete category" text={`Delete the category ${delCat?.name ?? ""}? This cannot be undone.`} label="Delete" onClose={() => setDelCat(null)} onConfirm={() => { if (delCat) dispatch(deleteSaleCategory(delCat.name)); setDelCat(null); toast("Category deleted"); }} />
		</>
	);
}
