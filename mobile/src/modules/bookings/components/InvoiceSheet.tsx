import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { View } from "react-native";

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

	// Builds the invoice as a real PDF file and opens the share sheet with it.
	const share = async () => {
		const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
		const row = (l: string, v: string, bold = false) => `<tr><td${bold ? ' style="font-weight:700"' : ""}>${esc(l)}</td><td class="r"${bold ? ' style="font-weight:700"' : ""}>${esc(v)}</td></tr>`;
		const terms = cfg.terms.trim();
		const html = `<html><head><meta charset="utf-8"/><style>
			body{font-family:Helvetica,Arial,sans-serif;color:#111;padding:28px;font-size:13px}
			h1{font-size:20px;margin:0}h2{font-size:12px;letter-spacing:1px;color:#666;margin:18px 0 6px}
			table{width:100%;border-collapse:collapse}td,th{padding:5px 4px;text-align:left;vertical-align:top}
			.r{text-align:right}.items td,.items th{border-bottom:1px solid #ddd}.muted{color:#666}
		</style></head><body>
			<h1>${esc(cfg.company)}</h1>
			<div>${esc(branch?.name)}</div>
			<div class="muted">${esc(branch?.address)}${branch?.phone ? " | Tel: " + esc(branch.phone) : ""}${branch?.gst ? " | GSTIN: " + esc(branch.gst) : ""}</div>
			<h2>TAX INVOICE</h2>
			<table>${row("Invoice No", inv.no)}${row("Date", dfmt(inv.date))}${row("Status", STATUS(inv.status))}</table>
			<h2>BILL TO</h2><div><b>${esc(cust.name)}</b></div><div class="muted">Phone: ${esc(cust.phone)}</div>
			<h2>BOOKING</h2><div><b>${esc(b.id)}</b></div><div class="muted">Pickup ${esc(dfmt(b.pickup))} | Return ${esc(dfmt(b.ret))}</div>
			<h2>ITEMS</h2>
			<table class="items"><tr><th>#</th><th>Description</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr>
			${lines.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.description)}${l.detail ? `<div class="muted">${esc(l.detail)}</div>` : ""}</td><td class="r">${l.qty}</td><td class="r">${esc(money(l.rate))}</td><td class="r">${esc(money(l.amount))}</td></tr>`).join("")}
			</table>
			<h2>PAYMENT DETAILS</h2>
			<table>${inv.payments.length ? inv.payments.map((p, i) => row(`${dfmt(p.date)} ${titleCase(p.mode)} ${payLabel(b, i)}${p.ref ? " Ref " + p.ref : ""}`, money(p.amt))).join("") : row("No payments yet", "")}</table>
			<h2>TOTALS</h2>
			<table>
				${row("Subtotal", money(inv.sub))}
				${inv.discount > 0 ? row("Discount", "- " + money(inv.discount)) : ""}
				${cfg.tax > 0 || inv.tax > 0 ? row("Taxable value", money(inv.sub - inv.discount)) + row(`CGST (${half}%)`, money(cgst)) + row(`SGST (${half}%)`, money(sgst)) : ""}
				${inv.lateFee ? row("Late fee", money(inv.lateFee)) : ""}
				${inv.damage ? row("Damage", money(inv.damage)) : ""}
				${row("TOTAL", money(total), true)}
				${full ? row("Paid amount", money(paid)) : row("Advance paid", money(adv)) + row("Amount due at pickup", money(Math.max(0, total - adv))) + row("Total paid", money(paid))}
				${row("Balance", money(balOf(b)), true)}
			</table>
			${terms ? `<h2>TERMS AND CONDITIONS</h2><div class="muted" style="white-space:pre-wrap">${esc(terms)}</div>` : ""}
			<p class="muted" style="margin-top:24px">For ${esc(cfg.company)}<br/>Thank you for choosing us.</p>
		</body></html>`;
		try {
			const { uri } = await Print.printToFileAsync({ html });
			if (!(await Sharing.isAvailableAsync())) return toast("Sharing is not available on this device");
			await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: "Invoice " + inv.no });
		} catch {
			toast("Could not create the invoice PDF");
		}
	};

	const cap = (t: string) => <AppText size="xs" weight="bold" color="muted" style={{ letterSpacing: 0.6 }}>{t}</AppText>;
	const rule = { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, marginTop: 12, gap: 4 } as const;

	return (
		<Sheet footer={
				<Row>
					<Button label="Download PDF" icon="download" variant="ghost" flex={1} onPress={share} />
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
					{cfg.terms.trim() ? <><AppText size="xs" weight="bold" color="muted" style={{ letterSpacing: 0.6 }}>TERMS AND CONDITIONS</AppText><AppText size="sm" color="muted">{cfg.terms.trim()}</AppText></> : null}
					<AppText size="sm" color="muted">For {cfg.company}</AppText>
					<AppText size="sm" color="muted">Thank you for choosing us.</AppText>
				</View>
			</Card>
		</Sheet>
	);
}
