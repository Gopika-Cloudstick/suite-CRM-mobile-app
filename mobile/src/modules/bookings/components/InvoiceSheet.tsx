import { useState } from "react";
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
import { ApiError } from "@/common/api/client";
import { deliverFile, fetchInvoicePdf } from "@/common/api/exporter";
import { buildInvoicePdf } from "../utils/invoicePdf";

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
	const [busy, setBusy] = useState<"save" | "share" | null>(null);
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

	// The PDF comes from the server, built from the rental shop's own invoice template and branding (as on the website).
	// "Download PDF" saves the file; "Share PDF" opens the share sheet with the PDF itself, never plain text.
	const send = async (mode: "save" | "share") => {
		if (busy) return;
		setBusy(mode);
		try {
			// The server's PDF is the shop's own invoice template and branding, the same file the website gives. Only if the server cannot
			// supply it (offline, not synced yet) is a copy made on the phone from the shop's details, so the person is never left without one.
			// Getting the file and handing it over are separate: a refused or cancelled save never starts a second, generic copy.
			let file: { uri: string; name: string };
			try {
				file = await fetchInvoicePdf(inv.no);
			} catch (serverError) {
				if (serverError instanceof ApiError && serverError.status === 401) throw serverError;
				file = await makeLocal();
			}
			const done = await deliverFile(file.uri, file.name, "pdf", mode);
			if (done === "saved") toast("Invoice PDF saved");
		} catch (e) {
			toast(e instanceof Error && e.message ? e.message : "Could not create the invoice PDF");
		} finally {
			setBusy(null);
		}
	};
	const makeLocal = () =>
		buildInvoicePdf({
				no: inv.no, company: cfg.company, branch: branch?.name,
				address: branch?.address ? branch.address + (branch.city && !branch.address.includes(branch.city) ? ", " + branch.city : "") : undefined,
				phone: branch?.phone, gst: branch?.gst, date: dfmt(inv.date), status: STATUS(inv.status),
				customer: cust.name, customerPhone: cust.phone, booking: b.id, pickup: dfmt(b.pickup), ret: dfmt(b.ret),
				lines: lines.map((l) => ({ description: l.description, detail: l.detail, qty: l.qty, rate: money(l.rate), amount: money(l.amount) })),
				payments: inv.payments.map((p, i) => ({ text: `${dfmt(p.date)} ${titleCase(p.mode)} ${payLabel(b, i)}${p.ref ? " Ref " + p.ref : ""}`, amount: money(p.amt) })),
				totals: [
					{ label: "Subtotal", value: money(inv.sub) },
					...(inv.discount > 0 ? [{ label: "Discount", value: "- " + money(inv.discount) }] : []),
					...(cfg.tax > 0 || inv.tax > 0 ? [{ label: "Taxable value", value: money(inv.sub - inv.discount) }, { label: `CGST (${half}%)`, value: money(cgst) }, { label: `SGST (${half}%)`, value: money(sgst) }] : []),
					...(inv.lateFee ? [{ label: "Late fee", value: money(inv.lateFee) }] : []),
					...(inv.damage ? [{ label: "Damage", value: money(inv.damage) }] : []),
					{ label: "TOTAL", value: money(total), bold: true },
					...(full ? [{ label: "Paid amount", value: money(paid) }] : [{ label: "Advance paid", value: money(adv) }, { label: "Amount due at pickup", value: money(Math.max(0, total - adv)) }, { label: "Total paid", value: money(paid) }]),
					{ label: "Balance", value: money(balOf(b)), bold: true },
				],
				terms: cfg.terms.trim(),
			});

	const cap = (t: string) => <AppText size="xs" weight="bold" color="muted" style={{ letterSpacing: 0.6 }}>{t}</AppText>;
	const rule = { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, marginTop: 12, gap: 4 } as const;

	return (
		<Sheet footer={
				<Row>
					<Button label="Download PDF" icon="download" variant="ghost" flex={1} loading={busy === "save"} disabled={!!busy} onPress={() => send("save")} />
					<Button label="Share PDF" icon="chat" flex={1} loading={busy === "share"} disabled={!!busy} onPress={() => send("share")} />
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
