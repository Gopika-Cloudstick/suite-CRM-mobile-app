import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";

import { deliverFile } from "@/common/api/exporter";
import { dfmt } from "@/common/utils/format";
import { openPrintDialog } from "@/common/utils/printDialog";
import type { Branch } from "@/modules/branches/types/branch.types";
import type { Alteration, Booking } from "@/modules/bookings/types/booking.types";
import { altGroupStatus, itemAlts } from "@/modules/bookings/utils/bookingMath";
import { SHEET_CSS } from "./sheetCss";

/** One garment of the sheet: the merged garment cell (name, code, tailor, due) beside every measurement of that garment. */
export interface AlterationSheetSection {
	garment: string;
	barcode: string;
	tailor: string;
	expected: string;
	rows: { location: string; requirement: string; description: string; tailor: string; expected: string; status: string }[];
}

/** The alteration sheet exactly as the website prints it: one page for the whole booking, every garment that has alterations. */
export interface AlterationSheet {
	company: string;
	/** The branch the booking belongs to: the sheet's "From" shows this branch's own details. */
	branch?: Branch;
	reference: string;
	customer: string;
	phone: string;
	pickup: string;
	/** Raw status of the whole booking's alterations: pending, in_progress or completed. */
	status: string;
	sections: AlterationSheetSection[];
}

// A4 in points, the paper the website prints on (the phone defaults to Letter).
const A4 = { width: 595, height: 842 };
export const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const words = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const generatedOn = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`; };

// The website's own logo, as a data URI so the page is self-contained (expo-print draws it off screen, with no network or app bundle).
let logoUri: string | null | undefined;
export async function logo(): Promise<string> {
	if (logoUri !== undefined) return logoUri ?? "";
	try {
		const asset = Asset.fromModule(require("../../../../assets/images/logo.png"));
		await asset.downloadAsync();
		const path = asset.localUri ?? asset.uri;
		logoUri = "data:image/png;base64," + (await FileSystem.readAsStringAsync(path, { encoding: FileSystem.EncodingType.Base64 }));
	} catch {
		logoUri = null; // the sheet still prints, without the logo
	}
	return logoUri ?? "";
}

// The website's address line: the address, then the city unless it is only the branch's name or already in the address.
export function branchLine(b?: Branch): string {
	if (!b) return "";
	const a = (b.address ?? "").trim();
	const c = (b.city ?? "").trim();
	const parts = [a];
	if (c && c.toLowerCase() !== (b.name ?? "").trim().toLowerCase() && !a.toLowerCase().includes(c.toLowerCase())) parts.push(c);
	return parts.filter(Boolean).join(", ");
}

/** The "From" panel's contents for a branch: its name, address line and GST / phone / email. */
export function branchFrom(b: Branch | undefined, company: string): string {
	const line = branchLine(b);
	const kv = b && (b.gst || b.phone || b.email)
		? `<dl class='po__kv'>${b.gst ? `<dt>GST</dt><dd>${esc(b.gst)}</dd>` : ""}${b.phone ? `<dt>Phone</dt><dd>${esc(b.phone)}</dd>` : ""}${b.email ? `<dt>Email</dt><dd>${esc(b.email)}</dd>` : ""}</dl>` : "";
	return `<p class='po__name'>${esc(b?.name ?? company)}</p>${line ? `<p class='po__line'>${esc(line)}</p>` : ""}${kv}`;
}

// The website's dates in the sheet: 08-Dec-2026.
const dash = (iso?: string | null) => dfmt(iso);
const toRow = (a: Alteration) => ({ location: a.loc, requirement: a.req ?? "", description: a.desc ?? "", tailor: a.tailor || "-", expected: a.due ? dash(a.due) : "-", status: a.status });

/** The sheet's data for a booking: every garment with alterations, its tailors, its last due date and each piece of work. */
export function buildAlterationSheet(b: Booking, o: { company: string; branch?: Branch; customer: string; phone: string; garmentOf: (gid: string) => { name: string; code: string } }): AlterationSheet {
	const garments = b.items.filter((it) => it.status !== "removed" && it.alt);
	const all: Alteration[] = garments.flatMap(itemAlts);
	return {
		company: o.company,
		branch: o.branch,
		reference: b.id,
		customer: o.customer,
		phone: o.phone,
		pickup: b.pickup,
		status: all.length ? altGroupStatus(all) : "pending",
		sections: garments.map((it) => {
			const list = itemAlts(it);
			const g = o.garmentOf(it.gid);
			const dues = list.map((a) => a.due).filter(Boolean).sort();
			return {
				garment: g.name,
				barcode: g.code,
				tailor: [...new Set(list.map((a) => a.tailor).filter(Boolean))].join(", ") || "-",
				expected: dues.length ? dash(dues[dues.length - 1]) : "-",
				rows: list.map(toRow)
			};
		})
	};
}

// The website's alteration sheet, element for element: header (logo, title, booking/status/pickup/date), From + Customer panels, the
// "Alterations" section (booking name + garment count, then a fixed table whose garment cell spans that garment's measurement rows),
// the tailor signature and the footer. Its stylesheet is SHEET_CSS, the website's own.
function sheetBody(s: AlterationSheet, logoSrc: string): string {
	const meta: [string, string][] = [["Booking", s.reference]];
	if (s.status) meta.push(["Status", words(s.status)]);
	if (s.pickup) meta.push(["Pickup", dfmt(s.pickup)]);
	meta.push(["Date", dfmt(todayIso())]);
	const sections = s.sections.filter((c) => c.rows.length > 0);
	const body = sections.map((c) => {
		const garment = `<td class='po__garment' rowspan='${c.rows.length}'><p class='po__name'>${esc(c.garment)}</p><p class='po__sub'>${esc(c.barcode)}</p><p class='po__line'>Tailor: <b>${esc(c.tailor)}</b></p><p class='po__line'>Due: <b>${esc(c.expected)}</b></p></td>`;
		return `<tbody style='page-break-inside:avoid;break-inside:avoid'>${c.rows.map((r, i) => `<tr>${i === 0 ? garment : ""}<td class='c'>${i + 1}</td><td>${esc(r.location)}</td><td>${esc(r.requirement)}${r.description ? `<div class='po__sub'>${esc(r.description)}</div>` : ""}</td></tr>`).join("")}</tbody>`;
	}).join("");
	const table = `<section class='po__section'><p class='po__name'>Booking ${esc(s.reference)} <span class='po__sub'>${sections.length}${sections.length === 1 ? " garment" : " garments"}</span></p><table class='po__table po__table--fixed'><thead><tr><th>Garment</th><th class='c'>#</th><th>Measurement</th><th>CM/Inch</th></tr></thead>${body}</table></section>`;
	const head = `<header class='po__head'>${logoSrc ? `<img class='po__logo' src='${logoSrc}' alt=''>` : `<span class='po__brand'>${esc(s.company)}</span>`}<div class='po__doc'><h1 class='po__title'>Alteration Sheet</h1><div class='po__meta'>${meta.map(([k, v]) => `<div>${esc(k)} <b>${esc(v)}</b></div>`).join("")}</div></div></header>`;
	const phone = s.phone ? `<dl class='po__kv po__kv--tag'><div style='display:contents'><dt>Phone</dt><dd>${esc(s.phone)}</dd></div></dl>` : "";
	const parties = `<section class='po__parties'><div class='po__from'><p class='po__label'>From</p>${branchFrom(s.branch, s.company)}</div><div class='po__panel'><p class='po__label'>Customer</p><p class='po__name'>${esc(s.customer || "-")}</p>${phone}</div></section>`;
	const sign = `<section class='po__sign'><p class='po__label'>Tailor signature</p><div class='po__sign-line'><b>For ${esc(s.company)}</b></div></section>`;
	const foot = `<footer class='po__foot'><span>${esc(s.company)} · Alteration ${esc(s.reference)}</span><span>Generated ${generatedOn()}</span></footer>`;
	return head + parties + `<section class='po__section'><p class='po__label'>Alterations</p>${table}</section>` + sign + foot;
}

const page = (title: string, inner: string) => `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${SHEET_CSS}@page{size:A4 portrait;margin:12mm}body{margin:0}</style></head><body><div class='po'>${inner}</div></body></html>`;

export async function alterationSheetHtml(s: AlterationSheet): Promise<string> {
	return page("Alteration " + s.reference, sheetBody(s, await logo()));
}

/** The alteration sheet as the phone's print dialog (which also offers Save as PDF). */
export async function printAlteration(s: AlterationSheet): Promise<void> {
	await openPrintDialog({ html: await alterationSheetHtml(s) });
}

/** The alteration sheet as a PDF file, saved in a chosen folder on Android and handed to the share sheet (Save to Files) on iOS. */
export async function alterationSheetPdf(s: AlterationSheet): Promise<"saved" | "shared"> {
	const name = "alteration-" + s.reference;
	return deliverOrPrint(await alterationSheetHtml(s), name);
}

// If the phone refuses to save or share the file (storage permissions differ by device), the system print dialog is opened instead:
// it needs no file access and has "Save as PDF", so the sheet can always be downloaded.
export async function deliverOrPrint(html: string, name: string): Promise<"saved" | "shared"> {
	try {
		return await deliverFile(await renderPdf(html, name), name, "pdf", "save");
	} catch {
		await openPrintDialog({ html });
		return "shared";
	}
}

// Renders HTML to a PDF file named after the document. If the full page cannot be rendered (an unreadable logo, an unsupported style,
// a page size the device refuses) it retries with simpler options, so a download never fails for cosmetic reasons.
async function renderPdf(html: string, name: string): Promise<string> {
	const plain = html.replace(/<img[^>]*>/g, "");
	const attempts: { html: string; opts: { width?: number; height?: number } }[] = [
		{ html, opts: { width: A4.width, height: A4.height } },
		{ html, opts: {} },
		{ html: plain, opts: {} }
	];
	let last: unknown;
	for (const a of attempts) {
		try {
			const { uri } = await Print.printToFileAsync({ html: a.html, ...a.opts });
			const base = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
			if (!base) return uri;
			// Each file gets its own folder, so two quick taps (or an earlier save that deleted its copy) can never remove the file being shared.
			const target = base + name.replace(/[^\w.-]+/g, "-") + "-" + Date.now() + ".pdf";
			try {
				await FileSystem.moveAsync({ from: uri, to: target });
				if ((await FileSystem.getInfoAsync(target)).exists) return target;
			} catch {
				/* fall through to the generated file */
			}
			return uri; // keep the generated file under its own name
		} catch (e) {
			last = e;
		}
	}
	throw last instanceof Error ? last : new Error("Could not create the PDF");
}
