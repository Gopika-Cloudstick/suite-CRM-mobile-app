import * as Print from "expo-print";

import { deliverFile } from "@/common/api/exporter";
import { dfmt, titleCase } from "@/common/utils/format";
import type { Alteration } from "@/modules/bookings/types/booking.types";

export interface AlterationPrint {
	company: string;
	branch?: string;
	booking: string;
	customer: string;
	phone: string;
	garment: string;
	code: string;
	pickup: string;
	list: Alteration[];
	history: { text: string; by: string; at: string }[];
}

const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// The alteration job sheet as a page: opens the phone's print dialog (which also offers Save as PDF).
export async function printAlteration(p: AlterationPrint): Promise<void> {
	const row = (l: string, v: string) => `<tr><td class="k">${esc(l)}</td><td>${esc(v) || "-"}</td></tr>`;
	const html = `<html><head><meta charset="utf-8"/><style>
		body{font-family:Helvetica,Arial,sans-serif;color:#111;padding:28px;font-size:13px}
		h1{font-size:20px;margin:0}h2{font-size:12px;letter-spacing:1px;color:#666;margin:18px 0 6px}
		table{width:100%;border-collapse:collapse}td,th{padding:5px 4px;text-align:left;vertical-align:top;border-bottom:1px solid #ddd}
		.k{width:38%;color:#666}.muted{color:#666}
	</style></head><body>
		<h1>${esc(p.company)}</h1>${p.branch ? `<div class="muted">${esc(p.branch)}</div>` : ""}
		<h2>ALTERATION JOB SHEET</h2>
		<table>${row("Booking", p.booking)}${row("Customer", p.customer)}${row("Phone", p.phone)}${row("Garment", `${p.garment} ${p.code}`.trim())}${row("Pickup date", dfmt(p.pickup))}</table>
		<h2>WORK TO DO</h2>
		<table><tr><th>#</th><th>Location / requirement</th><th>Tailor</th><th>Expected</th><th>Status</th></tr>
		${p.list.map((a, i) => `<tr><td>${i + 1}</td><td><b>${esc(a.loc)}</b>${a.req ? `<div>${esc(a.req)}</div>` : ""}${a.desc ? `<div class="muted">${esc(a.desc)}</div>` : ""}</td><td>${esc(a.tailor) || "-"}</td><td>${esc(dfmt(a.due))}</td><td>${esc(titleCase(a.status.replace(/_/g, " ")))}</td></tr>`).join("")}
		</table>
		${p.history.length ? `<h2>HISTORY</h2><table>${p.history.map((h) => `<tr><td>${esc(h.text)}</td><td>${esc(h.by)}</td><td>${esc(h.at)}</td></tr>`).join("")}</table>` : ""}
	</body></html>`;
	await Print.printAsync({ html });
}

/** One garment of a list and the alterations it is listed with (on a status tab, only those in that status). */
export interface AlterationPrintRow {
	booking: string;
	customer: string;
	garment: string;
	list: Alteration[];
}

const listHtml = (rows: AlterationPrintRow[], heading: string) => `<html><head><meta charset="utf-8"/><style>
	body{font-family:Helvetica,Arial,sans-serif;color:#111;padding:28px;font-size:12px}
	h1{font-size:18px;margin:0 0 4px}.muted{color:#666}
	table{width:100%;border-collapse:collapse;margin-top:12px}td,th{padding:5px 4px;text-align:left;vertical-align:top;border-bottom:1px solid #ddd}
</style></head><body>
	<h1>${esc(heading)}</h1><div class="muted">${rows.reduce((n, r) => n + r.list.length, 0)} alteration(s)</div>
	<table><tr><th>Booking</th><th>Customer</th><th>Garment</th><th>Work</th><th>Tailor</th><th>Expected</th><th>Status</th></tr>
	${rows.flatMap((r) => r.list.map((a) => `<tr><td>${esc(r.booking)}</td><td>${esc(r.customer)}</td><td>${esc(r.garment)}</td><td><b>${esc(a.loc)}</b>${a.req ? `<div>${esc(a.req)}</div>` : ""}${a.desc ? `<div class="muted">${esc(a.desc)}</div>` : ""}</td><td>${esc(a.tailor) || "-"}</td><td>${esc(dfmt(a.due))}</td><td>${esc(titleCase(a.status.replace(/_/g, " ")))}</td></tr>`)).join("")}
	</table>
</body></html>`;

/** Opens the print dialog for exactly these rows and alterations. */
export async function printAlterationRows(rows: AlterationPrintRow[], heading: string): Promise<void> {
	await Print.printAsync({ html: listHtml(rows, heading) });
}

/** The PDF of exactly the rows a status tab lists, saved or shared like the other downloads. */
export async function alterationListPdf(rows: AlterationPrintRow[], heading: string, name: string): Promise<"saved" | "shared"> {
	const { uri } = await Print.printToFileAsync({ html: listHtml(rows, heading) });
	return deliverFile(uri, name, "pdf", "save");
}
