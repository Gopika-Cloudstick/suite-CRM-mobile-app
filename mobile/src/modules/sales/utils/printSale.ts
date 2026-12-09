import * as FileSystem from "expo-file-system/legacy";
import { dfmt } from "@/common/utils/format";
import { openPrintDialog } from "@/common/utils/printDialog";
import type { Branch } from "@/modules/branches/types/branch.types";
import { amountInWords } from "@/modules/expenses/utils/expenseMath";
import { SHEET_CSS } from "@/modules/alterations/utils/sheetCss";
import { branchLine, deliverOrPrint, esc, generatedOn, logo } from "@/modules/alterations/utils/printAlteration";
import type { Product, Sale } from "../types/sale.types";
import { payLabel, round2, saleSubtotal, saleTotal } from "./saleMath";

// The sales invoice as the website prints it ("Tax Invoice": from / bill to, items, totals with CGST and SGST, amount in words,
// payment details, terms and the signatory), drawn from the sale the phone already holds, so it prints with no network.

// The website's amounts (₹1,200.00) and dates (08 Dec 2026).
const money2 = (n: number) => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dash = dfmt;

export interface SaleInvoiceOptions {
	company: string;
	terms: string;
	branch?: Branch;
	products: Product[];
}

// The print page is drawn off screen with no network, so each line's photo is fetched here and embedded as a data URI.
// A photo that cannot be fetched leaves an empty box (as the website does) and never blocks the invoice.
const photoCache = new Map<string, string>();
async function photoData(url?: string): Promise<string> {
	if (!url) return "";
	if (url.startsWith("data:")) return url;
	const hit = photoCache.get(url);
	if (hit) return hit;
	let temp = "";
	try {
		const ext = (url.split("?")[0].split(".").pop() ?? "").toLowerCase();
		const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : ext === "svg" ? "image/svg+xml" : ext === "gif" ? "image/gif" : "image/jpeg";
		let local = url;
		if (/^https?:/i.test(url)) {
			const dir = FileSystem.cacheDirectory;
			if (!dir) return "";
			temp = dir + "inv-photo-" + Math.random().toString(36).slice(2, 10);
			const r = await FileSystem.downloadAsync(url, temp);
			if (r.status < 200 || r.status >= 300) return "";
			local = temp;
		}
		const b64 = await FileSystem.readAsStringAsync(local, { encoding: FileSystem.EncodingType.Base64 });
		const out = `data:${mime};base64,${b64}`;
		photoCache.set(url, out);
		return out;
	} catch {
		return "";
	} finally {
		if (temp) await FileSystem.deleteAsync(temp, { idempotent: true }).catch(() => {});
	}
}

const CSS = "@page{size:A4 portrait;margin:12mm}body{margin:0}";

export async function saleInvoiceHtml(s: Sale, o: SaleInvoiceOptions): Promise<string> {
	const logoSrc = await logo();
	// The line's own photo (as the server sent it), else the product's current one.
	const photos = await Promise.all(s.items.map((i) => photoData(i[4] ?? o.products.find((x) => x.id === i[3])?.image)));
	const total = saleTotal(s);
	const sub = saleSubtotal(s);
	const discount = s.discount ?? 0;
	const taxPct = s.taxPct ?? 0;
	const tax = s.tax ?? 0;
	const cancelled = s.status === "cancelled";
	// A sale recorded before payments were kept is taken to be paid in full.
	const taken = s.payments?.length ? s.payments : [{ mode: s.mode, amt: total, at: s.date } as NonNullable<Sale["payments"]>[number]];
	const refunds = s.refunds ?? [];
	const refunded = refunds.reduce((t, p) => t + p.amt, 0);
	// As on the website: what was paid is the money taken less anything refunded.
	const paid = taken.reduce((t, p) => t + p.amt, 0) - refunded;
	const balance = cancelled ? 0 : Math.max(round2(total - paid), 0);
	const units = s.items.reduce((n, i) => n + i[1], 0);
	const halfTax = Math.round(tax * 50) / 100;
	const bank = taken.length === 1 && taken[0].bank ? " (" + taken[0].bank + ")" : "";
	const customer = s.cust && s.cust !== "-" ? s.cust : "Walk-in customer";
	const b = o.branch;
	const terms = o.terms.split("\n").filter((x) => x.trim() !== "");

	const row = (k: string, v: string, strong = false) => `<div class='po__totals-row${strong ? " po__totals-row--strong" : ""}'><span>${esc(k)}</span><span>${esc(v)}</span></div>`;
	const kv = (rows: [string, string][]) => `<dl class='po__kv po__kv--tag'>${rows.map(([k, v]) => `<div style='display:contents'><dt>${esc(k)}</dt><dd>${esc(v || "-")}</dd></div>`).join("")}</dl>`;
	const bill: [string, string][] = [];
	if (s.phone) bill.push(["Phone", s.phone]);
	bill.push(["Served by", s.staff || "-"], ["Payment", payLabel(s) + bank]);

	const fromKv = b && (b.gst || b.phone || b.email)
		? `<dl class='po__kv'>${b.gst ? `<dt>GST</dt><dd>${esc(b.gst)}</dd>` : ""}${b.phone ? `<dt>Phone</dt><dd>${esc(b.phone)}</dd>` : ""}${b.email ? `<dt>Email</dt><dd>${esc(b.email)}</dd>` : ""}</dl>` : "";
	const line = branchLine(b);

	const head = `<header class='po__head'>${logoSrc ? `<img class='po__logo' src='${logoSrc}' alt=''>` : `<span class='po__brand'>${esc(o.company)}</span>`}<div class='po__doc'><h1 class='po__title'>Tax Invoice</h1><div class='po__meta'><div>Invoice no <b>${esc(s.id)}</b></div><div>Date <b>${esc(dash(s.date))}</b></div><div>Status <b>${cancelled ? "Cancelled" : "Completed"}</b></div></div></div></header>`;
	const parties = `<section class='po__parties'><div class='po__from'><p class='po__label'>From</p><p class='po__name'>${esc(b?.name ?? o.company)}</p>${line ? `<p class='po__line'>${esc(line)}</p>` : ""}${fromKv}</div><div class='po__panel'><p class='po__label'>Bill to</p><p class='po__name'>${esc(customer)}</p>${kv(bill)}</div></section>`;
	const items = `<table class='po__table'><thead><tr><th class='c'>#</th><th class='photo'>Photo</th><th>Description</th><th class='r'>Qty</th><th class='r'>Rate (₹)</th><th class='r'>Amount (₹)</th></tr></thead><tbody>${s.items.map((i, k) => {
		const p = o.products.find((x) => x.id === i[3]);
		return `<tr><td class='c'>${k + 1}</td><td class='photo'>${photos[k] ? `<img class='po__photo' src='${photos[k]}' alt=''>` : "<span class='po__photo po__photo--empty'></span>"}</td><td><div class='po__item'>${esc(i[0])}</div>${p?.sku ? `<div class='po__sub'>Code: ${esc(p.sku)}</div>` : ""}</td><td class='r'>${i[1]}</td><td class='r'>${money2(i[2])}</td><td class='r'>${money2(i[1] * i[2])}</td></tr>`;
	}).join("")}</tbody></table>`;
	const totals = `<div class='po__totals'>${row("Total quantity", String(units))}${row("Subtotal", money2(sub))}${discount > 0 ? row("Discount", "-" + money2(discount)) : ""}${taxPct > 0 ? row("Taxable value", money2(sub - discount)) + row(`CGST (${taxPct / 2}%)`, money2(halfTax)) + row(`SGST (${taxPct / 2}%)`, money2(tax - halfTax)) : ""}<div class='po__total'><span>Total</span><span>${money2(total)}</span></div>${row(cancelled ? "Refunded" : "Total paid", money2(cancelled ? refunded : paid))}${row("Balance", money2(balance), true)}</div>`;
	const words = `<p class='po__words'>Amount in words: <b>${esc(amountInWords(total))}</b></p>`;
	const pays = !s.payments?.length ? `<p>Paid by ${esc(s.mode)}</p>` : taken.map((p) => `<div class='po__pay'><span>${esc(dash(p.at ?? s.date))} · ${esc(p.mode)}${p.ref ? " · Ref " + esc(p.ref) : ""}</span><span>${money2(p.amt)}</span></div>`).join("")
		+ refunds.map((p) => `<div class='po__pay'><span>${esc(dash(p.at ?? s.cancelledAt ?? s.date))} · ${esc(p.mode)} (refund)</span><span>-${money2(p.amt)}</span></div>`).join("");
	const section = (h: string, inner: string) => `<section class='po__section'><p class='po__label'>${esc(h)}</p>${inner}</section>`;
	const rest = section("Payment details", pays)
		+ (cancelled ? section("Status", "<span class='po__stamp'>CANCELLED</span>") : "")
		+ (terms.length ? section("Terms and conditions", `<ol>${terms.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>`) : "")
		+ `<section class='po__sign'><p class='po__label'>Authorised signatory</p><div class='po__sign-line'><b>For ${esc(o.company)}</b></div></section>`
		+ `<footer class='po__foot'><span>${esc(o.company)} · Invoice ${esc(s.id)}</span><span>Generated ${generatedOn()}</span></footer>`;

	return `<!doctype html><html><head><meta charset="utf-8"><title>${esc("Invoice " + s.id)}</title><style>${SHEET_CSS}${CSS}</style></head><body><div class='po'>${head}${parties}${items}${totals}${words}${rest}</div></body></html>`;
}

/** The invoice in the phone's print dialog (which also offers Save as PDF). */
export async function printSaleInvoice(s: Sale, o: SaleInvoiceOptions): Promise<void> {
	await openPrintDialog({ html: await saleInvoiceHtml(s, o) });
}

/** The invoice as a PDF file: saved in a chosen folder on Android, the share sheet on iOS. */
export async function saleInvoicePdf(s: Sale, o: SaleInvoiceOptions): Promise<"saved" | "shared"> {
	return deliverOrPrint(await saleInvoiceHtml(s, o), "invoice-" + s.id);
}
