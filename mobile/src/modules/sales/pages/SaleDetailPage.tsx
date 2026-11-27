import { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { Kv } from "@/common/components/ui/Kv";
import { ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { Row } from "@/common/components/ui/Rows";
import { dfmt, money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { saleCancelled } from "../store/saleSlice";
import { saleTotal } from "../utils/saleMath";

export default function SaleDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const dispatch = useAppDispatch();
	const s = useAppSelector((st) => st.sales.sales.find((x) => x.id === id));
	const [cancel, setCancel] = useState(false);
	if (!s) return <Screen title="Sale"><Empty text="Sale not found" /></Screen>;

	return (
		<>
			<Screen title={s.id}>
				<Card>
					<Row>
						<View style={{ flex: 1 }}>
							<AppText size="lg" weight="bold">{s.cust}</AppText>
							<AppText size="sm" color="muted">{dfmt(s.date)} · {s.staff}</AppText>
						</View>
						<Badge status={s.status} />
					</Row>
				</Card>
				<Card title="Items">
					{s.items.map((i, k) => <Kv key={k} label={`${i[0]} × ${i[1]}`} value={money(i[1] * i[2])} />)}
					<Kv label="Total" value={money(saleTotal(s))} total />
					<Kv label="Payment" value={s.mode} last />
				</Card>
				{s.notes ? <Card title="Notes"><AppText>{s.notes}</AppText></Card> : null}
				{s.status === "completed" ? <View style={{ marginTop: 12 }}><Button label="Cancel sale" variant="danger" block onPress={() => setCancel(true)} /></View> : null}
			</Screen>
			<ReasonSheet visible={cancel} title="Cancel sale" text="Stock goes back on the shelf." label="Cancel sale" onClose={() => setCancel(false)} onConfirm={(reason) => { dispatch(saleCancelled({ id: s.id, reason })); setCancel(false); toast("Sale cancelled"); }} />
		</>
	);
}
