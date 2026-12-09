import { saleCancelOnServer } from "@/common/api/writes";
import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge, Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { Banner } from "@/common/components/ui/Feedback";
import { Kv } from "@/common/components/ui/Kv";
import { ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { ListItem, Row, Stack } from "@/common/components/ui/Rows";
import { useCan, useCfg } from "@/common/hooks/useLookups";
import { toast } from "@/common/utils/toast";
import { printSaleInvoice, saleInvoicePdf } from "../utils/printSale";
import { dfmt, money, plural } from "@/common/utils/format";
import { useAppSelector } from "@/store/hooks";
import { payLabel, saleSubtotal, saleTotal } from "../utils/saleMath";

export default function SaleDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const can = useCan();
	const s = useAppSelector((st) => st.sales.sales.find((x) => x.id === id));
	const products = useAppSelector((st) => st.sales.products);
	const branch = useAppSelector((st) => st.branches.branches.find((b) => b.id === s?.branch));
	const [cancel, setCancel] = useState(false);
	const [saving, setSaving] = useState(false);
	const cfg = useCfg();
	if (!s) return <Screen title="Sale"><Empty text="Sale not found" /></Screen>;
	const invoice = { company: cfg.company, terms: cfg.terms, branch, products };
	const print = () => { printSaleInvoice(s, invoice).catch(() => toast("Could not open the print dialog")); };
	const download = async () => {
		if (saving) return;
		setSaving(true);
		try { if ((await saleInvoicePdf(s, invoice)) === "saved") toast("Invoice PDF saved"); }
		catch (e) { toast(e instanceof Error && e.message ? e.message : "Could not create the invoice PDF"); }
		finally { setSaving(false); }
	};
	const units = s.items.reduce((n, i) => n + i[1], 0);
	const total = saleTotal(s);

	// What was taken, and (once cancelled) paid back. A sale recorded before payments were kept is taken to be paid in full.
	const taken = s.payments?.length ? s.payments : [{ mode: s.mode, amt: total }];
	const paid = taken.reduce((t, p) => t + p.amt, 0);
	const refunded = (s.refunds ?? []).reduce((t, p) => t + p.amt, 0);
	const state = s.status === "cancelled" ? { label: "Cancelled and refunded", color: "danger" as const } : paid + 0.005 >= total ? { label: "Paid", color: "success" as const } : { label: "Balance " + money(total - paid), color: "warning" as const };

	return (
		<>
			<Screen title={s.id}>
				<Card>
					<Row>
						<View style={{ flex: 1 }}>
							<AppText size="lg" weight="bold">{s.cust && s.cust !== "-" ? s.cust : "Walk-in customer"}</AppText>
							{s.phone ? <AppText size="sm" color="muted">{s.phone}</AppText> : null}
							<AppText size="sm" color="muted">{dfmt(s.date)}{branch ? " at " + branch.name : ""}</AppText>
						</View>
						<Badge status={s.status} />
					</Row>
				</Card>
				{s.status === "cancelled" ? <View style={{ marginTop: 16 }}><Banner flush color="danger" title="This sale was cancelled" text={`Cancelled${s.cancelledAt ? " on " + dfmt(s.cancelledAt) : ""}${(s.cancelReason ?? "").trim() ? ": " + s.cancelReason : ""}. The items are back in stock${refunded ? " and " + money(refunded) + " was paid back" : ""}.`} /></View> : null}
				<Card collapsible title="Sale">
					<Kv label="Sales person" value={s.staff || "-"} />
					<Kv label="Payment" value={payLabel(s) + (taken.length === 1 && taken[0].bank ? " (" + taken[0].bank + ")" : "")} />
					<Kv label="Branch" value={branch ? [branch.name, branch.city.trim().toLowerCase() === branch.name.trim().toLowerCase() ? "" : branch.city, branch.phone].filter(Boolean).join(", ") : "-"} last={!s.notes} />
					{s.notes ? <Kv label="Notes" value={s.notes} last /> : null}
				</Card>
				<Card collapsible title="Items" actions={<Pill label={`${plural(s.items.length, "item")} · ${units} pcs`} color="statusReady" />}>
					<Stack>
						{s.items.map((i, k) => {
							const p = products.find((x) => x.id === i[3]);
							return (
								<ListItem
									key={k}
									title={i[0]}
									subtitle={p ? p.sku : undefined}
									lines={[`${money(i[2])} each`, ...(p && (p.size || p.color) ? [[p.size && "Size " + p.size, p.color].filter(Boolean).join(" · ")] : [])]}
									right={<><AppText size="sm" color="muted">× {i[1]}</AppText><AppText weight="bold">{money(i[1] * i[2])}</AppText></>}
									onPress={p ? () => router.push({ pathname: "/product/[id]", params: { id: p.id } }) : undefined}
								/>
							);
						})}
					</Stack>
				</Card>
				<Card collapsible title="Summary">
					<Kv label="Subtotal" value={money(saleSubtotal(s))} />
					<Kv label="Discount" value={"−" + money(s.discount ?? 0)} />
					<Kv label={`Tax (${s.taxPct ?? 0}%)`} value={money(s.tax ?? 0)} />
					<Kv label="Total" value={money(total)} total last />
				</Card>
				<Card collapsible title="Payments" actions={<Pill label={state.label} color={state.color} />}>
					{taken.map((p, k) => <Kv key={"in" + k} label={`${p.mode}${p.bank ? " · " + p.bank : ""}${p.ref ? " · Ref " + p.ref : ""} · ${dfmt(p.at ?? s.date)}`} value={"+ " + money(p.amt)} last={k === taken.length - 1 && !s.refunds?.length} />)}
					{(s.refunds ?? []).map((p, k, a) => <Kv key={"out" + k} label={`${p.mode} (refund) · ${dfmt(p.at ?? s.cancelledAt ?? s.date)}`} value={"− " + money(p.amt)} last={k === a.length - 1} />)}
				</Card>
				<View style={{ gap: 12, marginTop: 16 }}>
					<Button label="Print invoice" icon="print" variant="ghost" block onPress={print} />
					<Button label="Download PDF" icon="download" variant="ghost" block loading={saving} disabled={saving} onPress={download} />
				</View>
				{s.status === "completed" && can("Sales", "change") ?<View style={{ marginTop: 12 }}><Button label="Cancel sale" variant="danger" block onPress={() => setCancel(true)} /></View> : null}
			</Screen>
			<ReasonSheet visible={cancel} title="Cancel sale" text="Stock is restored and the payment is reversed. The reason is kept with the sale." label="Cancel sale" onClose={() => setCancel(false)} onConfirm={(reason) => { setCancel(false); void saleCancelOnServer(s.id, reason); }} />
		</>
	);
}
