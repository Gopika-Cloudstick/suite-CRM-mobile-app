import { Share, View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Kv } from "@/common/components/ui/Kv";
import { Row } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useCfg, useCustomers, useGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, money, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import { advancePaid, invoiceLines, paidInFull, payLabel, pendingDiscount, taxSplit } from "@/modules/invoices/utils/invoiceMath";
import type { Booking } from "../types/booking.types";
import { balOf, invTotal, paidOf } from "../utils/bookingMath";

interface Props {
	booking: Booking;
	visible: boolean;
	onClose: () => void;
}

const STATUS = (s: string) => (s === "changed" ? "Changed / Exchange" : titleCase(s));

// The tax invoice, laid out as on the website: the seller's branch, the invoice and booking details, who it is billed to,
// each garment and accessory with its rate, the payments, and the totals with the tax split into CGST and SGST.
export function InvoiceSheet({ booking: b, visible, onClose }: Props) {
	const { colors } = useTheme();
	const cfg = useCfg();
	const branch = useAppSelector((s) => s.branches.branches.find((x) => x.id === b.branch));
	const requests = useAppSelector((s) => s.discounts.requests);
	const garments = useGarments();
	const cust = useCustomers().find((c) => c.id === b.cust)!;
	const inv = b.invoice;
	if (!inv) return null;

	const lines = invoiceLines(b, garments);
	const total = invTotal(b);
	const paid = paidOf(b);
	const adv = advancePaid(b);
	const full = paidInFull(b);
	const { cgst, sgst } = taxSplit(inv.tax);
	const awaiting = pendingDiscount(b, requests);
	const half = (cfg.tax / 2).toFixed(2);

	const share = () => {
		const text = [
			`${cfg.company} - TAX INVOICE ${inv.no}`,
			`Date ${dfmt(inv.date)} | Status ${STATUS(inv.status)}`,
			`Bill to: ${cust.name}, ${cust.phone}`,
			`Booking ${b.id}: pickup ${dfmt(b.pickup)}, return ${dfmt(b.ret)}`,
			...lines.map((l) => `${l.description}  ${l.qty} x ${money(l.rate)} = ${money(l.amount)}`),
			`Subtotal ${money(inv.sub)}`,
			...(inv.discount ? [`Discount -${money(inv.discount)}`] : []),
			...(inv.tax ? [`CGST ${money(cgst)}, SGST ${money(sgst)}`] : []),
			...(inv.lateFee ? [`Late fee ${money(inv.lateFee)}`] : []),
			...(inv.damage ? [`Damage ${money(inv.damage)}`] : []),
			`Total ${money(total)}, paid ${money(paid)}, balance ${money(balOf(b))}`
		].join("\n");
		Share.share({ message: text }).catch(() => toast("Could not share"));
	};

	const cap = (t: string) => <AppText size="xs" weight="bold" color="muted" style={{ letterSpacing: 0.6 }}>{t}</AppText>;
	const rule = { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, marginTop: 12, gap: 4 } as const;

	return (
		<Sheet footer={
				<Row>
					<Button label="Download PDF" icon="download" variant="ghost" flex={1} onPress={() => toast("Invoice PDF is not available in the demo build")} />
					<Button label="Share" icon="chat" flex={1} onPress={share} />
				</Row>
			} visible={visible} title={"Invoice " + inv.no} onClose={onClose}>
			<Card style={{ marginTop: 0 }}>
				<AppText size="lg" weight="bold">{cfg.company}</AppText>
				<AppText weight="semibold">{branch?.name}</AppText>
				{branch?.address ? <AppText size="sm" color="muted">{branch.address}{branch.city && !branch.address.includes(branch.city) ? ", " + branch.city : ""}</AppText> : null}
				{branch?.phone ? <AppText size="sm" color="muted">Tel: {branch.phone}</AppText> : null}
				{branch?.gst ? <AppText size="sm" color="muted">GSTIN: {branch.gst}</AppText> : null}

				<View style={rule}>
					<AppText weight="heavy" style={{ letterSpacing: 1 }}>TAX INVOICE</AppText>
					<Kv label="Invoice No" value={inv.no} />
					<Kv label="Date" value={dfmt(inv.date)} />
					<Kv label="Status" value={STATUS(inv.status)} last />
				</View>

				<View style={rule}>
					{cap("BILL TO")}
					<AppText weight="bold">{cust.name}</AppText>
					<AppText size="sm" color="muted">Phone: {cust.phone}</AppText>
				</View>

				<View style={rule}>
					{cap("BOOKING")}
					<AppText weight="bold">{b.id}</AppText>
					<AppText size="sm" color="muted">Pickup {dfmt(b.pickup)} | Return {dfmt(b.ret)}</AppText>
				</View>

				<View style={rule}>
					{cap("ITEMS")}
					{lines.map((l, i) => (
						<View key={l.key} style={{ flexDirection: "row", gap: 10, paddingVertical: 6 }}>
							<AppText size="sm" color="muted" style={{ width: 18 }}>{i + 1}</AppText>
							<View style={{ flex: 1 }}>
								<AppText weight="semibold">{l.description}</AppText>
								{l.detail ? <AppText size="sm" color="muted">{l.detail}</AppText> : null}
								<AppText size="sm" color="muted">{l.qty} × {money(l.rate)}</AppText>
							</View>
							<AppText weight="semibold">{money(l.amount)}</AppText>
						</View>
					))}
				</View>

				<View style={rule}>
					{cap("PAYMENT DETAILS")}
					{inv.payments.length ? inv.payments.map((p, i) => (
						<View key={i} style={{ flexDirection: "row", justifyContent: "space-between", gap: 8, paddingVertical: 3 }}>
							<AppText size="sm" style={{ flex: 1 }}>{dfmt(p.date)} {titleCase(p.mode)} {payLabel(b, i)}{p.ref ? " Ref " + p.ref : ""}</AppText>
							<AppText size="sm" weight="semibold">{money(p.amt)}</AppText>
						</View>
					)) : <AppText size="sm" color="muted">No payments yet</AppText>}
				</View>

				<View style={rule}>
					<Kv label="Subtotal" value={money(inv.sub)} />
					{inv.discount > 0 ? <Kv label="Discount" value={"- " + money(inv.discount)} /> : null}
					{awaiting > 0 ? <Kv label="Discount requested (awaiting approval, not applied)" value={money(awaiting)} /> : null}
					{cfg.tax > 0 || inv.tax > 0 ? (
						<>
							<Kv label="Taxable value" value={money(inv.sub - inv.discount)} />
							<Kv label={`CGST (${half}%)`} value={money(cgst)} />
							<Kv label={`SGST (${half}%)`} value={money(sgst)} />
						</>
					) : null}
					{inv.lateFee ? <Kv label="Late fee" value={money(inv.lateFee)} /> : null}
					{inv.damage ? <Kv label="Damage" value={money(inv.damage)} /> : null}
					<Kv label="TOTAL" value={money(total)} total />
					{full ? <Kv label="Paid amount" value={money(paid)} /> : (
						<>
							<Kv label="Advance paid" value={money(adv)} />
							<Kv label="Amount due at pickup" value={money(Math.max(0, total - adv))} />
							<Kv label="Total paid" value={money(paid)} />
						</>
					)}
					<Kv label="Balance" value={<AppText weight="heavy" color={balOf(b) ? "danger" : "success"}>{money(balOf(b))}</AppText>} last />
				</View>

				<View style={rule}>
					<AppText size="sm" color="muted">For {cfg.company}</AppText>
					<AppText size="sm" color="muted">Thank you for choosing us.</AppText>
				</View>
			</Card>
		</Sheet>
	);
}
