import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { Kv, KvList } from "@/common/components/ui/Kv";
import { LinkText } from "@/common/components/ui/Section";
import { Row } from "@/common/components/ui/Rows";
import { useBooking, useCfg, useCustomers, useGarments } from "@/common/hooks/useLookups";
import { dfmt, money, titleCase } from "@/common/utils/format";
import { DiscountSheet } from "@/modules/bookings/components/DiscountSheet";
import { InvoiceSheet } from "@/modules/bookings/components/InvoiceSheet";
import { PaymentSheet } from "@/modules/bookings/components/PaymentSheet";
import { balOf, invTotal, itemRent, paidOf } from "@/modules/bookings/utils/bookingMath";

export default function InvoiceDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const cfg = useCfg();
	const garments = useGarments();
	const b = useBooking(id);
	const c = useCustomers().find((x) => x.id === b?.cust);
	const [sheet, setSheet] = useState<"" | "pay" | "invoice" | "discount">("");
	const inv = b?.invoice;
	if (!b || !inv || !c) return <Screen title="Invoice"><Empty text="Invoice not found" /></Screen>;
	const close = () => setSheet("");

	return (
		<>
			<Screen title={inv.no}>
				<Card>
					<Row>
						<View style={{ flex: 1 }}>
							<AppText size="lg" weight="bold">{c.name}</AppText>
							<Row gap={4}><AppText size="sm" color="muted">{dfmt(inv.date)} ·</AppText><LinkText label={b.id} onPress={() => router.push({ pathname: "/booking/[id]", params: { id: b.id } })} /></Row>
						</View>
						<Badge status={inv.status} />
					</Row>
				</Card>
				<Card title="Items">
					{b.items.filter((i) => i.status !== "removed").map((it) => <Kv key={it.gid} label={garments.find((g) => g.id === it.gid)!.name} value={money(itemRent(it, garments.find((g) => g.id === it.gid)!))} />)}
					<KvList rows={[["Subtotal", money(inv.sub)], ...(inv.discount ? [["Discount", "- " + money(inv.discount)] as [string, string]] : []), [`Tax (${cfg.tax}%)`, money(inv.tax)], ...(inv.lateFee ? [["Late fee", money(inv.lateFee)] as [string, string]] : []), ...(inv.damage ? [["Damage charges", money(inv.damage)] as [string, string]] : []), ["Total", money(invTotal(b)), true], ["Paid", money(paidOf(b))], ["Balance", money(balOf(b))]]} />
				</Card>
				<Card title="Payments">
					{inv.payments.length ? inv.payments.map((x, i) => <Kv key={i} label={dfmt(x.date) + " · " + titleCase(x.mode)} value={money(x.amt)} />) : <AppText color="muted">No payments yet.</AppText>}
				</Card>
				<View style={{ marginTop: 12, gap: 12 }}>
					{balOf(b) > 0 && inv.status === "active" ? <Button label="Add payment" block onPress={() => setSheet("pay")} /> : null}
					<Button label="View invoice" variant="ghost" block onPress={() => setSheet("invoice")} />
					{inv.status === "active" ? <Button label="Add discount" variant="ghost" block onPress={() => setSheet("discount")} /> : null}
				</View>
			</Screen>
			<PaymentSheet booking={b} visible={sheet === "pay"} onClose={close} />
			<InvoiceSheet booking={b} visible={sheet === "invoice"} onClose={close} />
			<DiscountSheet booking={b} visible={sheet === "discount"} onClose={close} />
		</>
	);
}
