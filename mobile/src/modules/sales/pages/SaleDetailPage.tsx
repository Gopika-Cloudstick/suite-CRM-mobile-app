import { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { Banner } from "@/common/components/ui/Feedback";
import { Kv } from "@/common/components/ui/Kv";
import { ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { Row } from "@/common/components/ui/Rows";
import { dfmt, money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { saleCancelled } from "../store/saleSlice";
import { saleSubtotal, saleTotal } from "../utils/saleMath";

export default function SaleDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const dispatch = useAppDispatch();
	const s = useAppSelector((st) => st.sales.sales.find((x) => x.id === id));
	const [cancel, setCancel] = useState(false);
	if (!s) return <Screen title="Sale"><Empty text="Sale not found" /></Screen>;
	const units = s.items.reduce((n, i) => n + i[1], 0);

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
				{s.status === "cancelled" ? <Banner color="danger" title="This sale was cancelled" text={(s.cancelReason ?? "").trim() ? `Reason: ${s.cancelReason}. The items are back in stock.` : "The items are back in stock."} /> : null}
				<Card title={`Items (${units})`}>
					{s.items.map((i, k) => <Kv key={k} label={`${i[0]} × ${i[1]}`} value={money(i[1] * i[2])} />)}
					<Kv label="Subtotal" value={money(saleSubtotal(s))} />
					{s.discount ? <Kv label="Discount" value={"−" + money(s.discount)} /> : null}
					{s.tax ? <Kv label={`Tax (${s.taxPct ?? 0}%)`} value={money(s.tax)} /> : null}
					<Kv label="Total" value={money(saleTotal(s))} total last />
				</Card>
				<Card title="Payment">
					{s.payments?.length ? s.payments.map((p, k) => <Kv key={k} label={p.mode + (p.bank ? " · " + p.bank : "")} value={money(p.amt)} last={k === s.payments!.length - 1} />) : <Kv label="Payment" value={s.mode} last />}
				</Card>
				{s.notes ? <Card title="Notes"><AppText>{s.notes}</AppText></Card> : null}
				{s.status === "completed" ? <View style={{ marginTop: 12 }}><Button label="Cancel sale" variant="danger" block onPress={() => setCancel(true)} /></View> : null}
			</Screen>
			<ReasonSheet visible={cancel} title="Cancel sale" text="The items go back on the shelf and the sale no longer counts. The reason is kept with the sale." label="Cancel sale" onClose={() => setCancel(false)} onConfirm={(reason) => { dispatch(saleCancelled({ id: s.id, reason })); setCancel(false); toast("Sale cancelled, stock restored"); }} />
		</>
	);
}
