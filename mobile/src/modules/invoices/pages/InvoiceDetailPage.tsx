import { invoiceDeleteOnServer } from "@/common/api/writes";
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
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { LinkText } from "@/common/components/ui/Section";
import { Row } from "@/common/components/ui/Rows";
import { GarmentThumb } from "@/modules/inventory/components/GarmentVisuals";
import { useBooking, useCan, useSpecial, useCfg, useCustomers, useGarments, useStaffName } from "@/common/hooks/useLookups";
import { dfmt, money, tfmt, titleCase } from "@/common/utils/format";
import { useAppSelector } from "@/store/hooks";
import { DiscountSheet } from "@/modules/bookings/components/DiscountSheet";
import { InvoiceViewer } from "@/modules/bookings/components/InvoiceViewer";
import { PaymentSheet } from "@/modules/bookings/components/PaymentSheet";
import { balOf, invTotal, paidOf } from "@/modules/bookings/utils/bookingMath";
import { InvoiceEditSheet } from "../components/InvoiceEditSheet";
import { InvoiceStatusSheet } from "../components/InvoiceStatusSheet";
import { advancePaid, invoiceLines, paidInFull, payLabel, pendingDiscount, taxSplit } from "../utils/invoiceMath";

const STATUS = (s: string) => (s === "changed" ? "Changed / Exchange" : titleCase(s));
const stamp = (at?: string) => (at ? dfmt(at.slice(0, 10)) + (at.length > 10 ? ", " + tfmt(at.slice(11)) : "") : "");

export default function InvoiceDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const cfg = useCfg();
	const can = useCan();
	const staffName = useStaffName();
	const special = useSpecial();
	const garments = useGarments();
	const requests = useAppSelector((s) => s.discounts.requests);
	const b = useBooking(id);
	const c = useCustomers().find((x) => x.id === b?.cust);
	const branch = useAppSelector((s) => s.branches.branches.find((x) => x.id === b?.branch));
	const [sheet, setSheet] = useState<"" | "pay" | "invoice" | "discount" | "edit" | "status" | "delete">("");
	const inv = b?.invoice;
	if (!b || !inv || !c) return <Screen title="Invoice"><Empty text="Invoice not found" /></Screen>;
	const close = () => setSheet("");
	const active = inv.status === "active";
	const mayChange = can("Invoice", "change");
	const bal = balOf(b);
	const total = invTotal(b);
	const adv = advancePaid(b);
	const full = paidInFull(b);
	const { cgst, sgst } = taxSplit(inv.tax);
	const awaiting = pendingDiscount(b, requests);
	const half = (cfg.tax / 2).toFixed(2);
	const lines = invoiceLines(b, garments);

	return (
		<>
			<Screen title={inv.no}>
				<Card>
					<Row>
						<View style={{ flex: 1 }}>
							<AppText size="lg" weight="bold">{c.name}</AppText>
							<AppText size="sm" color="muted">{c.phone}</AppText>
							<Row gap={4}><AppText size="sm" color="muted">{dfmt(inv.date)} ·</AppText><LinkText label={b.id} onPress={() => router.push({ pathname: "/booking/[id]", params: { id: b.id } })} /></Row>
						</View>
						<Badge status={inv.status} label={STATUS(inv.status)} />
					</Row>
					<KvList rows={[
						["Branch", branch?.name || "-"],
						["Pickup", dfmt(b.pickup)],
						["Return due", dfmt(b.ret)],
						["Advance", money(inv.advance)],
						["Created by", staffName(inv.by || b.handledBy) || "-"]
					]} />
				</Card>

				{inv.status === "cancelled" || inv.status === "closed" ? (
					<Card title={inv.status === "cancelled" ? "Cancelled" : "Closed"}>
						<KvList rows={[["Reason", inv.statusReason || "-"], ["By", inv.statusBy || "-"], ["On", inv.statusAt ? stamp(inv.statusAt) : "-"]]} />
					</Card>
				) : null}

				<Card collapsible title="Items">
					{lines.map((l, i) => (
						<View key={l.key} style={{ flexDirection: "row", gap: 10, paddingVertical: 8 }}>
							<AppText size="sm" color="muted" style={{ width: 18 }}>{i + 1}</AppText>
							{l.hex ? <GarmentThumb image={l.image} hex={l.hex} size={48} /> : null}
							<View style={{ flex: 1 }}>
								<AppText weight="semibold">{l.description}</AppText>
								{l.detail ? <AppText size="sm" color="muted">{l.detail}</AppText> : null}
								<AppText size="sm" color="muted">{l.qty} × {money(l.rate)}</AppText>
							</View>
							<AppText weight="semibold">{money(l.amount)}</AppText>
						</View>
					))}
					<KvList rows={[
						["Subtotal", money(inv.sub)],
						...(inv.discount ? [["Discount", "- " + money(inv.discount)] as [string, string]] : []),
						...(awaiting ? [["Discount requested (awaiting approval, not applied)", money(awaiting)] as [string, string]] : []),
						...(cfg.tax > 0 || inv.tax > 0 ? [["Taxable value", money(inv.sub - inv.discount)] as [string, string], [`CGST (${half}%)`, money(cgst)] as [string, string], [`SGST (${half}%)`, money(sgst)] as [string, string]] : []),
						...(inv.lateFee ? [["Late fee", money(inv.lateFee)] as [string, string]] : []),
						...(inv.damage ? [["Damage charges", money(inv.damage)] as [string, string]] : []),
						["Total", money(total), true],
						...(full ? [["Paid amount", money(paidOf(b))] as [string, string]] : [["Advance paid", money(adv)] as [string, string], ["Amount due at pickup", money(Math.max(0, total - adv))] as [string, string], ["Total paid", money(paidOf(b))] as [string, string]]),
						["Balance", <AppText key="b" weight="semibold" color={bal ? "danger" : "success"}>{money(bal)}</AppText>]
					]} />
				</Card>

				<Card collapsible title="Payments">
					{inv.payments.length ? inv.payments.map((x, i) => (
						<Kv key={i} label={`${dfmt(x.date)}${x.at && x.at.length > 10 ? ", " + tfmt(x.at.slice(11)) : ""} · ${titleCase(x.mode)} · ${payLabel(b, i)}${x.ref ? " · Ref " + x.ref : ""}${x.by ? " · " + x.by : ""}`} value={money(x.amt)} last={i === inv.payments.length - 1} />
					)) : <AppText color="muted">No payments yet.</AppText>}
				</Card>

				{inv.notes ? <Card title="Notes"><AppText>{inv.notes}</AppText></Card> : null}

				<View style={{ marginTop: 12, gap: 12 }}>
					{bal > 0 && active ? <Button label={"Add payment " + money(bal)} block onPress={() => setSheet("pay")} /> : null}
					<Button label="View invoice" variant="ghost" block onPress={() => setSheet("invoice")} />
					{active ? <Button label="Add discount" variant="ghost" block onPress={() => setSheet("discount")} /> : null}
					{active && mayChange ? <Button label="Edit invoice" variant="ghost" block onPress={() => setSheet("edit")} /> : null}
					{active && mayChange ? <Button label="Cancel or close invoice" variant="danger" block onPress={() => setSheet("status")} /> : null}
					{!active && mayChange && special("delete_invoice") ? <Button label="Delete permanently" variant="danger" block onPress={() => setSheet("delete")} /> : null}
				</View>
			</Screen>
			<PaymentSheet booking={b} visible={sheet === "pay"} onClose={close} />
			<InvoiceViewer booking={b} visible={sheet === "invoice"} onClose={close} />
			<DiscountSheet booking={b} visible={sheet === "discount"} onClose={close} />
			<InvoiceEditSheet booking={b} visible={sheet === "edit"} onClose={close} />
			<InvoiceStatusSheet booking={b} visible={sheet === "status"} onClose={close} />
			<ConfirmSheet
				visible={sheet === "delete"}
				title="Delete invoice permanently?"
				text={`This permanently deletes the invoice ${inv.no}, its items, discounts and payments.`}
				label="Delete"
				onClose={close}
				onConfirm={() => { close(); void invoiceDeleteOnServer(inv.no).then((r) => { if (r !== undefined) router.back(); }); }}
			/>
		</>
	);
}
