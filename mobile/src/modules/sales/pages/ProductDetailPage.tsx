import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { Half, Kpi, KpiGrid, Row } from "@/common/components/ui/Rows";
import { money } from "@/common/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { adjustStock } from "../store/saleSlice";

export default function ProductDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const dispatch = useAppDispatch();
	const p = useAppSelector((s) => s.sales.products.find((x) => x.id === id));
	if (!p) return <Screen title="Product"><Empty text="Product not found" /></Screen>;

	return (
		<Screen title={p.name}>
			<Card>
				<AppText size="lg" weight="bold">{p.name}</AppText>
				<AppText size="sm" color="muted">{p.sku} · {p.cat}</AppText>
			</Card>
			<View style={{ marginTop: 12 }}>
				<KpiGrid>
					<Half><Kpi label="Price" value={money(p.price)} /></Half>
					<Half><Kpi label="In stock" value={p.stock} color={p.stock ? undefined : "danger"} /></Half>
				</KpiGrid>
			</View>
			<View style={{ marginTop: 12 }}>
				<Row>
					<Button label="− 1 stock" variant="ghost" flex={1} onPress={() => dispatch(adjustStock({ id: p.id, delta: -1 }))} />
					<Button label="+ 1 stock" flex={1} onPress={() => dispatch(adjustStock({ id: p.id, delta: 1 }))} />
				</Row>
			</View>
		</Screen>
	);
}
