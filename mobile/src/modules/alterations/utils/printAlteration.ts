import * as Print from "expo-print";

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
