import { productActiveOnServer, refreshProductHistory } from "@/common/api/writes";
import { useEffect, useState } from "react";
import { Modal, Pressable, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge, Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { KvList } from "@/common/components/ui/Kv";
import { Half, Kpi, KpiGrid, ListItem, Row, Stack } from "@/common/components/ui/Rows";
import { Section } from "@/common/components/ui/Section";
import { useCan } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, money, titleCase } from "@/common/utils/format";
import { BarcodeView, GarmentThumb } from "@/modules/inventory/components/GarmentVisuals";
import { useAppSelector } from "@/store/hooks";
import { ProductFormSheet } from "../components/ProductFormSheet";
import { StockSheet } from "../components/SaleSheets";

export default function ProductDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { colors } = useTheme();
	const can = useCan();
	const p = useAppSelector((s) => s.sales.products.find((x) => x.id === id));
	// What happened to the product is read from the server when it is opened.
	useEffect(() => { if (id) void refreshProductHistory(String(id)); }, [id]);
	const sales = useAppSelector((s) => s.sales.sales);
	const events = useAppSelector((s) => s.sales.events);
	const branches = useAppSelector((s) => s.branches.branches);
	const { width } = useWindowDimensions();
	const [zoom, setZoom] = useState(false);
	const [dialog, setDialog] = useState<"" | "edit" | "stock">("");
	if (!p) return <Screen title="Product"><Empty text="Product not found" /></Screen>;

	const mayChange = can("Sales", "change");
	// Every sale this product is on, whatever the branch.
	const lines = sales.flatMap((s) => s.items.filter((i) => i[3] === p.id).map((i) => ({ s, qty: i[1], price: i[2] })));
	const counted = lines.filter((l) => l.s.status !== "cancelled");
	const units = counted.reduce((n, l) => n + l.qty, 0);
	const revenue = counted.reduce((t, l) => t + l.qty * l.price, 0);
	const history = events.filter((e) => e.pid === p.id).slice().sort((a, b) => b.at.localeCompare(a.at) || Number(b.id.slice(2)) - Number(a.id.slice(2)));
	const close = () => setDialog("");

	return (
		<>
			<Screen title={p.name}>
					{p.image ? (
						<Pressable onPress={() => setZoom(true)} accessibilityRole="imagebutton" accessibilityLabel={`Photo of ${p.name}. Tap to enlarge`} style={{ width: "100%", height: Math.min(Math.round(width * 0.8), 340), borderRadius: 16, overflow: "hidden", marginBottom: 12, backgroundColor: colors.muted }}>
							<Image source={{ uri: p.image }} style={{ width: "100%", height: "100%" }} contentFit="contain" cachePolicy="memory-disk" recyclingKey={p.image} transition={120} accessibilityIgnoresInvertColors />
						</Pressable>
					) : null}
				<Card>
					<Row>
						<GarmentThumb image={p.image} hex={colors.muted} size={72} />
						<View style={{ flex: 1, gap: 6 }}>
							<AppText size="lg" weight="bold">{p.name}</AppText>
							<AppText size="sm" color="muted" mono>{p.sku}</AppText>
							<Pill label={p.active ? "Active" : "Inactive"} color={p.active ? "success" : "statusRetired"} />
						</View>
					</Row>
				</Card>
				<View style={{ marginTop: 12 }}>
					<KpiGrid>
						<Half><Kpi label="In stock" value={p.stock} color={p.stock ? "success" : "danger"} /></Half>
						<Half><Kpi label="Sale price" value={money(p.price)} /></Half>
						<Half><Kpi label="Units sold" value={units} /></Half>
						<Half><Kpi label="Revenue" value={money(revenue)} /></Half>
					</KpiGrid>
				</View>
				{mayChange ? (
					<View style={{ marginTop: 16, gap: 12 }}>
						<Row>
							<Button label="Update stock" flex={1} onPress={() => setDialog("stock")} />
							<Button label="Edit" icon="edit" variant="ghost" flex={1} onPress={() => setDialog("edit")} />
						</Row>
						<Button label={p.active ? "Deactivate product" : "Activate product"} variant={p.active ? "danger" : "ghost"} block onPress={() => { void productActiveOnServer(p.id, !p.active); }} />
					</View>
				) : null}

				<Section title="Product details" />
				<Card style={{ marginTop: 0 }}>
					<KvList
						rows={[
							["Status", p.active ? "Active" : "Inactive"],
							["SKU", p.sku],
							["Category", p.cat || "-"],
							["Brand", p.brand || "-"],
							["Size", p.size || "-"],
							["Colour", p.color || "-"],
							["Branch", branches.find((b) => b.id === p.branch)?.name ?? "-"],
							["Added on", dfmt(p.created)],
							["Cost price", money(p.cost)],
							["Sale price", money(p.price)],
							["Margin per unit", money(p.price - p.cost)]
						]}
					/>
				</Card>

				<Section title="Label" />
				<Card style={{ marginTop: 0 }}><BarcodeView value={p.sku} /></Card>

				<Section title="Sales" />
				{lines.length ? (
					<Stack>
						{lines.map((l) => (
							<ListItem key={l.s.id} title={l.s.id} subtitle={dfmt(l.s.date)} lines={[`${l.qty} × ${money(l.price)}`]} right={<><Badge status={l.s.status} /><AppText size="sm" weight="bold">{money(l.qty * l.price)}</AppText></>} onPress={() => router.push({ pathname: "/sale/[id]", params: { id: l.s.id } })} />
						))}
					</Stack>
				) : <AppText color="muted">Not sold yet</AppText>}

				<Section title="Activity" />
				{history.length ? (
					<Stack>
						{history.map((e) => <ListItem key={e.id} title={titleCase(e.action)} subtitle={`${dfmt(e.at.slice(0, 10))} ${e.at.slice(11)}`} lines={[e.desc, "By " + e.by]} />)}
					</Stack>
				) : <AppText color="muted">No activity recorded</AppText>}
			</Screen>
			{p.image ? (
					<Modal visible={zoom} transparent animationType="fade" onRequestClose={() => setZoom(false)} statusBarTranslucent>
						<Pressable onPress={() => setZoom(false)} accessibilityLabel="Close photo" style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.92)", justifyContent: "center" }}>
							<Image source={{ uri: p.image }} style={{ width: "100%", height: "80%" }} contentFit="contain" cachePolicy="memory-disk" />
						</Pressable>
					</Modal>
				) : null}
				<ProductFormSheet visible={dialog === "edit"} product={p} onClose={close} />
			<StockSheet visible={dialog === "stock"} product={p} onClose={close} />
		</>
	);
}
