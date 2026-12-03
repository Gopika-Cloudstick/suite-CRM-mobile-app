import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";


export interface InvoicePdfData {
	no: string;
	company: string;
	branch?: string;
	address?: string;
	phone?: string;
	gst?: string;
	date: string;
	status: string;
	customer: string;
	customerPhone: string;
	booking: string;
	pickup: string;
	ret: string;
	lines: { description: string; detail: string; qty: number; rate: string; amount: string }[];
	payments: { text: string; amount: string }[];
	totals: { label: string; value: string; bold?: boolean }[];
	terms: string;
}

const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function html(d: InvoicePdfData): string {
	return `<html><head><meta charset="utf-8"/><style>
		body{font-family:Helvetica,Arial,sans-serif;color:#111;padding:28px;font-size:13px}
		h1{font-size:20px;margin:0}h2{font-size:11px;letter-spacing:1px;color:#666;margin:18px 0 6px}
		table{width:100%;border-collapse:collapse}td,th{padding:5px 4px;text-align:left;vertical-align:top;border-bottom:1px solid #ddd}
		.r{text-align:right}.muted{color:#666}.b{font-weight:bold}.title{font-size:16px;font-weight:bold;letter-spacing:1px;margin-top:18px}
	</style></head><body>
		<h1>${esc(d.company)}</h1>
		${d.branch ? `<div class="b">${esc(d.branch)}</div>` : ""}
		${d.address ? `<div class="muted">${esc(d.address)}</div>` : ""}
		${d.phone ? `<div class="muted">Tel: ${esc(d.phone)}</div>` : ""}
		${d.gst ? `<div class="muted">GSTIN: ${esc(d.gst)}</div>` : ""}
		<div class="title">TAX INVOICE</div>
		<table><tr><td class="muted">Invoice No</td><td class="r">${esc(d.no)}</td></tr><tr><td class="muted">Date</td><td class="r">${esc(d.date)}</td></tr><tr><td class="muted">Status</td><td class="r">${esc(d.status)}</td></tr></table>
		<h2>BILL TO</h2><div class="b">${esc(d.customer)}</div><div class="muted">Phone: ${esc(d.customerPhone)}</div>
		<h2>BOOKING</h2><div class="b">${esc(d.booking)}</div><div class="muted">Pickup ${esc(d.pickup)} | Return ${esc(d.ret)}</div>
		<h2>ITEMS</h2>
		<table><tr><th>#</th><th>Description</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr>
		${d.lines.map((l, i) => `<tr><td>${i + 1}</td><td><b>${esc(l.description)}</b>${l.detail ? `<div class="muted">${esc(l.detail)}</div>` : ""}</td><td class="r">${l.qty}</td><td class="r">${esc(l.rate)}</td><td class="r">${esc(l.amount)}</td></tr>`).join("")}
		</table>
		<h2>PAYMENT DETAILS</h2>
		<table>${d.payments.length ? d.payments.map((p) => `<tr><td>${esc(p.text)}</td><td class="r">${esc(p.amount)}</td></tr>`).join("") : `<tr><td class="muted">No payments yet</td></tr>`}</table>
		<h2>TOTALS</h2>
		<table>${d.totals.map((t) => `<tr class="${t.bold ? "b" : ""}"><td>${esc(t.label)}</td><td class="r">${esc(t.value)}</td></tr>`).join("")}</table>
		${d.terms ? `<h2>TERMS AND CONDITIONS</h2><div class="muted">${esc(d.terms)}</div>` : ""}
		<p class="muted">For ${esc(d.company)}<br/>Thank you for choosing us.</p>
	</body></html>`;
}

// Builds the invoice PDF on the phone itself (no server needed) and returns the file.
export async function buildInvoicePdf(d: InvoicePdfData): Promise<{ uri: string; name: string }> {
	const { uri } = await Print.printToFileAsync({ html: html(d) });
	const name = "invoice-" + d.no.replace(/[^\w.-]+/g, "-");
	// Give the file its proper name so the saved/shared copy is not called "Print_xxxx.pdf".
	const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
	let file = uri;
	if (dir) {
		const target = dir + name + ".pdf";
		try {
			await FileSystem.deleteAsync(target, { idempotent: true });
			await FileSystem.moveAsync({ from: uri, to: target });
			file = target;
		} catch { /* keep the original file */ }
	}
	return { uri: file, name };
}
