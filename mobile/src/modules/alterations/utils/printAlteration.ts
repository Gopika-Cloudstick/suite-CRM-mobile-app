import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";

import { deliverFile } from "@/common/api/exporter";
import { dfmt } from "@/common/utils/format";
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
const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const words = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const generatedOn = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`; };

// The website's own logo, as a data URI so the page is self-contained (expo-print draws it off screen, with no network or app bundle).
let logoUri: string | null | undefined;
async function logo(): Promise<string> {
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

// The website's dates in the sheet: 08-Dec-2026.
const dash = (iso?: string | null) => { const t = dfmt(iso); return t.split(" ").length === 3 ? t.split(" ").join("-") : t; };
const toRow = (a: Alteration) => ({ location: a.loc, requirement: a.req ?? "", description: a.desc ?? "", tailor: a.tailor || "-", expected: a.due ? dash(a.due) : "-", status: a.status });

/** The sheet's data for a booking: every garment with alterations, its tailors, its last due date and each piece of work. */
export function buildAlterationSheet(b: Booking, o: { company: string; customer: string; phone: string; garmentOf: (gid: string) => { name: string; code: string } }): AlterationSheet {
	const garments = b.items.filter((it) => it.status !== "removed" && it.alt);
	const all: Alteration[] = garments.flatMap(itemAlts);
	return {
		company: o.company,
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

const ALT_CSS = `.at{margin:0 0 14px;page-break-inside:auto}
.at__band{display:flex;justify-content:space-between;align-items:center;gap:12px;background:#f4f2ee;padding:10px 14px;margin-bottom:4px}
.at__book{font-size:13px;font-weight:700;color:#1b1b1f}
.at__info{font-size:10.5px;color:#6b7a90}
.at__info i{font-style:normal;padding:0 6px;color:#9aa6b8}
.at__table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:11px}
.at__table th{background:#1f1b18;color:#fff;text-align:left;font-size:9px;font-weight:700;text-transform:uppercase;padding:8px 6px;letter-spacing:.02em}
.at__table td{padding:9px 6px;border-bottom:1px solid #e4ded6;vertical-align:top;color:#1b1b1f;word-wrap:break-word}
.at__table .r{text-align:right}
.at__table tr{page-break-inside:avoid;break-inside:avoid}`;

/** The website's booking block: a grey band (booking, customer, pickup, count), then one row per alteration with every garment of the booking together. */
function bookingTable(reference: string, all: AlterationSheetSection[], customer = "", pickup = ""): string {
	const sections = all.filter((c) => c.rows.length > 0);
	const n = sections.reduce((t, c) => t + c.rows.length, 0);
	const info = [customer, pickup ? "Pickup " + dash(pickup) : "", `${n} ${n === 1 ? "alteration" : "alterations"}`].filter(Boolean).map(esc).join("<i>|</i>");
	const body = sections.map((c) => c.rows.map((r, i) => `<tr><td>${i === 0 ? esc(`${c.garment} (${c.barcode})`) : ""}</td><td>${esc(r.location)}</td><td>${esc(r.requirement)}</td><td>${esc(r.tailor)}</td><td>${esc(r.expected)}</td><td>${esc(words(r.status))}</td><td class='r'>0.00</td></tr>`).join("")).join("");
	return `<section class='at'><div class='at__band'><span class='at__book'>Booking ${esc(reference)}</span><span class='at__info'>${info}</span></div><table class='at__table'><colgroup><col style='width:22%'><col style='width:15%'><col style='width:12%'><col style='width:15%'><col style='width:16%'><col style='width:12%'><col style='width:8%'></colgroup><thead><tr><th>Garment</th><th>Measurement</th><th>CM/Inch</th><th>Assigned To</th><th>Expected Completion</th><th>Status</th><th class='r'>Charge</th></tr></thead><tbody>${body}</tbody></table></section>`;
}

function sheetBody(s: AlterationSheet, logoSrc: string): string {
	const meta: [string, string][] = [["Booking", s.reference]];
	if (s.status) meta.push(["Status", words(s.status)]);
	if (s.pickup) meta.push(["Pickup", dfmt(s.pickup)]);
	meta.push(["Date", dfmt(todayIso())]);
	const table = bookingTable(s.reference, s.sections, s.customer, s.pickup);
	return `<header class='po__head'>${logoSrc ? `<img class='po__logo' src='${logoSrc}' alt=''>` : `<span class='po__brand'>${esc(s.company)}</span>`}<div class='po__doc'><h1 class='po__title'>Alteration Sheet</h1><div class='po__meta'>${meta.map(([k, v]) => `<div>${esc(k)} <b>${esc(v)}</b></div>`).join("")}</div></div></header>`
		+ `<div style='margin-top:18px'>${table}</div>`
		+ `<footer class='po__foot'><span>${esc(s.company)} · Alteration ${esc(s.reference)}</span><span>Generated ${generatedOn()}</span></footer>`;
}

const page = (title: string, inner: string) => `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${SHEET_CSS}${ALT_CSS}@page{size:A4 portrait;margin:12mm}body{margin:0}</style></head><body><div class='po'>${inner}</div></body></html>`;

export async function alterationSheetHtml(s: AlterationSheet): Promise<string> {
	return page("Alteration " + s.reference, sheetBody(s, await logo()));
}

/** The alteration sheet as the phone's print dialog (which also offers Save as PDF). */
export async function printAlteration(s: AlterationSheet): Promise<void> {
	await Print.printAsync({ html: await alterationSheetHtml(s) });
}

/** The alteration sheet as a PDF file, saved in a chosen folder on Android and handed to the share sheet (Save to Files) on iOS. */
export async function alterationSheetPdf(s: AlterationSheet): Promise<"saved" | "shared"> {
	const name = "alteration-" + s.reference;
	return deliverOrPrint(await alterationSheetHtml(s), name);
}

// If the phone refuses to save or share the file (storage permissions differ by device), the system print dialog is opened instead:
// it needs no file access and has "Save as PDF", so the sheet can always be downloaded.
async function deliverOrPrint(html: string, name: string): Promise<"saved" | "shared"> {
	try {
		return await deliverFile(await renderPdf(html, name), name, "pdf", "save");
	} catch {
		await Print.printAsync({ html });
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

/** One garment of a list and the alterations it is listed with (on a status tab, only those in that status). */
export interface AlterationPrintRow {
	booking: string;
	customer: string;
	phone?: string;
	pickup?: string;
	garment: string;
	code: string;
	list: Alteration[];
}

// The list follows the website's sheet: one block per booking, with every garment of that booking (and every alteration of each
// garment) together under it, instead of one flat row per alteration.
async function listHtml(rows: AlterationPrintRow[], heading: string): Promise<string> {
	const logoSrc = await logo();
	const n = rows.reduce((t, r) => t + r.list.length, 0);
	const byBooking = new Map<string, AlterationPrintRow[]>();
	for (const r of rows) byBooking.set(r.booking, [...(byBooking.get(r.booking) ?? []), r]);
	const blocks = [...byBooking.entries()].map(([booking, garments]) => {
		const sections: AlterationSheetSection[] = garments.map((r) => {
			const dues = r.list.map((a) => a.due).filter(Boolean).sort();
			return {
				garment: r.garment,
				barcode: r.code,
				tailor: [...new Set(r.list.map((a) => a.tailor).filter(Boolean))].join(", ") || "-",
				expected: dues.length ? dash(dues[dues.length - 1]) : "-",
				rows: r.list.map(toRow)
			};
		});
		return bookingTable(booking, sections, garments[0].customer, garments[0].pickup);
	}).join("");
	return page(heading, `<header class='po__head'>${logoSrc ? `<img class='po__logo' src='${logoSrc}' alt=''>` : ""}<div class='po__doc'><h1 class='po__title'>${esc(heading)}</h1><div class='po__meta'><div>Bookings <b>${byBooking.size}</b></div><div>Alterations <b>${n}</b></div><div>Date <b>${esc(dfmt(todayIso()))}</b></div></div></div></header>`
		+ `<div style='margin-top:18px'>${blocks}</div>`
		+ `<footer class='po__foot'><span>${esc(heading)}</span><span>Generated ${generatedOn()}</span></footer>`);
}

/** Opens the print dialog for exactly these rows and alterations. */
export async function printAlterationRows(rows: AlterationPrintRow[], heading: string): Promise<void> {
	await Print.printAsync({ html: await listHtml(rows, heading) });
}

/** The PDF of exactly the rows a status tab lists, saved or shared like the other downloads. */
export async function alterationListPdf(rows: AlterationPrintRow[], heading: string, name: string): Promise<"saved" | "shared"> {
	return deliverOrPrint(await listHtml(rows, heading), name);
}
