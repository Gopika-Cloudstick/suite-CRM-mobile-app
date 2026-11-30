// Turns what the backend sends into the shapes the screens already use. Ids become strings; a booking is known by its
// booking number (BK-...), which is what staff read out, and the number the server needs is looked up in `bookingIds`.
import { FILES_URL } from "./config";
import type { Branch } from "@/modules/branches/types/branch.types";
import type { Alteration, Booking, BookingItem, Damage, Handover, Invoice, Payment } from "@/modules/bookings/types/booking.types";
import type { Customer } from "@/modules/customers/types/customer.types";
import type { Garment, AccessoryItem, Category } from "@/modules/inventory/types/inventory.types";
import type { AppSettings } from "@/modules/settings/types/settings.types";
import type { PermissionMap, Role, SpecialKey, SpecialMap, Staff, StaffType } from "@/modules/staff/types/staff.types";

export const bookingIds = new Map<string, number>(); // booking number -> server id
export const itemIds = new Map<string, number>(); // `${booking number}|${garment id}` -> booking item id
export const alterationIds = new Map<string, number>(); // `${booking number}|${garment id}|${n}` -> alteration id
export const invoiceIds = new Map<string, number>(); // invoice number -> server id
export const apiBookingId = (no: string) => bookingIds.get(no);
export const numId = (id: string) => Number(id);

const day = (s?: string | null) => (s ? String(s).slice(0, 10) : "");
const stamp = (s?: string | null) => (s ? String(s).slice(0, 16).replace("T", " ") : "");
const file = (u?: string | null) => (u ? (u.startsWith("http") ? u : FILES_URL + u) : undefined);

// Garments have a colour name on the server; the screens want a swatch, so common names get their own and the rest a stable one.
const COLORS: Record<string, string> = { black: "#23252b", white: "#f4f1ea", ivory: "#e9e2d0", cream: "#efe6cf", navy: "#2c3e66", blue: "#2f5fa3", red: "#b73a45", maroon: "#7b1f2b", wine: "#6d2236", green: "#2f7d4f", emerald: "#1f6b4f", gold: "#c9a24a", golden: "#c9a24a", beige: "#cdb996", sand: "#cdb996", pink: "#e8b9b5", blush: "#e8b9b5", grey: "#8d8f96", gray: "#8d8f96", silver: "#b8bbc2", brown: "#6b4a32", teal: "#2b8a8f", purple: "#6d4aa0", orange: "#d9772b", yellow: "#d9b72b", slate: "#56627a", crimson: "#b73a45" };
export function colorHex(name: string): string {
	const k = (name || "").toLowerCase().trim();
	if (COLORS[k]) return COLORS[k];
	const hit = Object.keys(COLORS).find((c) => k.includes(c));
	if (hit) return COLORS[hit];
	let h = 0;
	for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) % 360;
	return `hsl(${h}, 35%, 55%)`;
}

export const mapBranch = (b: any): Branch => ({
	id: String(b.id),
	name: b.name,
	code: b.code,
	city: b.city ?? "",
	phone: b.contact_number ?? "",
	email: b.email ?? "",
	gst: b.gst_id ?? "",
	deposit: !!b.deposit_enabled,
	depositPct: Number(b.deposit_percent) || 0,
	address: b.address ?? "",
	prefix: b.barcode_prefix ?? b.code ?? "",
	active: b.is_active !== false,
	test: !!b.is_test,
	barcodeDigits: b.barcode_digits ?? undefined
});

export const mapCustomer = (c: any): Customer => ({
	id: String(c.id),
	code: c.customer_code ?? "",
	name: c.name,
	phone: c.phone,
	email: c.email ?? "",
	city: c.city ?? "",
	address: c.address ?? "",
	idType: c.id_proof_type ?? "",
	idNo: c.id_proof_number ?? "",
	idDoc: c.id_proof_url ? "ID proof" : undefined,
	type: c.is_sale_customer ? "sale" : "rental",
	branch: c.branch_id ? String(c.branch_id) : "",
	since: day(c.created_at),
	createdBy: c.created_by ? String(c.created_by) : undefined,
	notes: Array.isArray(c.notes) ? c.notes.map((n: any) => [n.note ?? n.text ?? "", day(n.created_at), n.created_by_name ?? n.by] as [string, string, string?]) : []
});

export const mapCategory = (c: any): Category => ({ name: c.name, active: c.is_active !== false, image: file(c.image_url) });
export const mapAccessory = (a: any): AccessoryItem => ({ id: String(a.id), name: a.name, price: Number(a.rental_price) || 0, active: a.is_active !== false });

export const mapGarment = (g: any, acc: any[] = g.accessories ?? []): Garment => ({
	id: String(g.id),
	bc: g.barcode,
	name: g.name,
	cat: g.category_name ?? g.category?.name ?? "",
	brand: g.brand ?? "",
	size: g.size ?? "",
	color: g.color ?? "",
	branch: String(g.branch_id),
	status: g.status,
	rents: g.rental_count ?? 0,
	rent: Number(g.rental_price) || 0,
	cost: Number(g.purchase_cost) || 0,
	grade: g.condition_grade ?? "A",
	bought: day(g.purchase_date),
	hex: colorHex(g.color),
	acc: acc.map((a: any) => ({ id: String(a.id ?? a.accessory_id), name: a.name, price: Number(a.rental_price ?? a.price) || 0 })),
	desc: g.description ?? "",
	active: g.is_active !== false,
	image: file(g.image_url),
	home: g.home_branch_id && g.home_branch_id !== g.branch_id ? String(g.home_branch_id) : undefined
});

const STAFF_TYPES = ["sales", "tailor", "manager", "accountant"];
export const mapStaff = (s: any): Staff => ({
	id: String(s.id),
	name: s.name,
	role: s.role_name ?? "",
	type: STAFF_TYPES.includes(s.staff_type) ? (s.staff_type as StaffType) : undefined,
	autoAssign: s.auto_assign,
	branch: s.branch_id ? String(s.branch_id) : "",
	active: s.is_active !== false,
	phone: s.phone ?? "",
	email: s.email ?? "",
	code: s.staff_code ?? "",
	joined: day(s.joining_date),
	maxDiscount: Number(s.max_discount_pct) || 0,
	password: ""
});

// "Booking_Management": { can_view_booking, can_change_booking } -> module "Booking": { view, change }
const MODULE_NAMES: Record<string, string> = { Sale: "Sales", "Stock Transfer": "Stock transfer", "Financial Year": "Financial year", "Role And Permission": "Role" };
const SPECIALS: Record<string, SpecialKey> = { can_delete_invoice: "delete_invoice", can_backdate_invoice: "backdate_invoice", can_skip_advance: "skip_advance", can_custom_invoice_number: "custom_invoice_number", can_backdate_return: "backdate_return", can_approve_discount: "approve_discount", can_authorize_booking_removal: "authorize_booking_removal" };

export function mapPermissions(roleId: string, byModule: Record<string, Record<string, boolean>>) {
	const perms: PermissionMap = { [roleId]: {} };
	const special = { [roleId]: Object.fromEntries(Object.values(SPECIALS).map((k) => [k, false])) } as SpecialMap;
	Object.entries(byModule ?? {}).forEach(([group, keys]) => {
		let name = group.replace(/_Management$/, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
		name = MODULE_NAMES[name] ?? name;
		const view = Object.entries(keys).some(([k, v]) => v && k.startsWith("can_view_"));
		const change = Object.entries(keys).some(([k, v]) => v && k.startsWith("can_change_"));
		perms[roleId][name] = { view, change };
		Object.entries(keys).forEach(([k, v]) => { if (SPECIALS[k]) special[roleId][SPECIALS[k]] = !!v; });
	});
	return { perms, special };
}

export const mapRole = (r: any): Role => ({ id: String(r.id), name: r.name, description: r.description, active: r.is_active !== false, system: !!r.is_system });

export function mapSettings(s: Record<string, string>): Partial<AppSettings> {
	const n = (k: string, d = 0) => (s[k] !== undefined && s[k] !== "" && !isNaN(Number(s[k])) ? Number(s[k]) : d);
	const b = (k: string, d = false) => (s[k] === undefined ? d : s[k] === "true");
	let slabs: AppSettings["lateSlabs"] = [];
	try {
		const raw = JSON.parse(s.late_fee_slabs || "[]");
		slabs = (Array.isArray(raw) ? raw : []).map((x: any) => ({ from: Number(x.from ?? x.from_days ?? 0), to: Number(x.to ?? x.to_days ?? 0), amount: Number(x.amount ?? x.fee ?? 0) }));
	} catch { /* a damaged value means no slabs */ }
	return {
		company: s.company_name || "Urban Club",
		tax: n("tax_percent"),
		advance: n("advance_percent"),
		enforceAdvance: b("enforce_advance", true),
		deposit: b("deposit_enabled", true),
		depositPct: n("deposit_percent"),
		lateFee: n("late_fee_daily_amount"),
		lateGraceDays: n("late_fee_grace_days"),
		lateCap: n("late_fee_cap"),
		lateSlabs: slabs,
		lateFeeType: s.late_fee_type === "slab" ? "slab" : "daily",
		maxDiscountPct: n("max_discount_percent", 100),
		bufferDays: n("buffer_days"),
		bulkThreshold: n("bulk_threshold"),
		bulkRule: s.bulk_assign_rule === "round_robin" ? "round_robin" : "least_open",
		bulkStaffType: (["sales", "manager", "tailor", "accountant"].includes(s.bulk_assign_staff_type) ? s.bulk_assign_staff_type : "sales") as AppSettings["bulkStaffType"],
		pickupReminderDays: n("reminder_pickup_days_before", 1),
		returnReminderDays: n("reminder_return_days_before", 1),
		requireId: b("require_id_proof"),
		countryCode: s.whatsapp_country_code || "91",
		terms: s.invoice_terms ?? ""
	};
}

const mapAlteration = (a: any): Alteration => ({
	loc: a.location ?? "",
	req: a.requirement ?? "",
	desc: a.description ?? "",
	tailor: a.assigned_staff_name ?? "",
	due: day(a.expected_completion_date),
	status: a.status,
	completedAt: a.completed_at ? stamp(a.completed_at) : undefined
});

export function mapInvoice(inv: any, detail?: any): Invoice | null {
	if (!inv) return null;
	invoiceIds.set(inv.invoice_number, inv.id);
	const late = Number(inv.late_fee_amount ?? 0);
	const dmg = Number(inv.damage_amount ?? 0);
	const payments: Payment[] = (detail?.payments ?? [])
		.filter((p: any) => p.direction !== "out")
		.map((p: any) => ({ amt: Number(p.amount), mode: p.mode, date: day(p.paid_at), ref: p.reference ?? "", type: p.payment_type === "advance" ? "advance" : "payment", by: p.staff_name, at: stamp(p.paid_at) }));
	return {
		no: inv.invoice_number,
		status: inv.status,
		sub: Number(inv.subtotal ?? 0),
		discount: Number(inv.discount_amount ?? 0),
		tax: Number(inv.tax_amount ?? 0),
		total: Math.max(0, Number(inv.total_amount ?? 0) - late - dmg),
		advance: Number(inv.advance_required ?? inv.advance_amount ?? 0),
		date: day(inv.billing_date),
		payments,
		lateFee: late || undefined,
		damage: dmg || undefined,
		notes: detail?.notes ?? undefined
	};
}

export function mapBooking(b: any, invoiceDetail?: any): Booking {
	bookingIds.set(b.booking_number, b.id);
	const alts: any[] = b.alterations ?? [];
	const items: BookingItem[] = (b.items ?? []).map((it: any) => {
		itemIds.set(`${b.booking_number}|${it.garment_id}`, it.id);
		const raw = alts.filter((a) => a.booking_item_id === it.id);
		raw.forEach((a, n) => alterationIds.set(`${b.booking_number}|${it.garment_id}|${n}`, a.id));
		const mine = raw.map(mapAlteration);
		return {
			gid: String(it.garment_id),
			acc: (it.accessories ?? []).map((a: any) => String(a.accessory_id)),
			alt: mine[0] ?? null,
			more: mine.length > 1 ? mine.slice(1) : undefined,
			deliveredAt: it.delivered_at ? stamp(it.delivered_at) : null,
			returnedAt: it.returned_at ? stamp(it.returned_at) : null,
			status: it.status === "removed" ? "removed" : "active",
			deliveredBy: it.delivered_by_name || undefined,
			returnedBy: it.returned_by_name || undefined,
			price: it.list_price && Number(it.rent_price) !== Number(it.list_price) ? Number(it.rent_price) : undefined
		} as BookingItem;
	});
	const handovers: Handover[] = (b.handovers ?? []).map((h: any) => ({ kind: h.kind, name: h.person_name ?? "", phone: h.person_phone ?? "", self: !!h.is_customer, idOk: !!h.id_verified, notes: h.notes ?? "", staff: h.staff_name ?? "", at: stamp(h.created_at) }));
	const damages: Damage[] = (b.damages ?? []).map((d: any) => ({ gid: String(d.garment_id), desc: d.description ?? "", missing: d.missing_items ?? "", repair: Number(d.repair_cost) || 0, replace: Number(d.replacement_cost) || 0, photos: (d.photos ?? []).map((p: any) => file(p.url)).filter(Boolean) as string[] }));
	const dep = b.deposit;
	const deposit = Number(b.deposit_amount) > 0 || dep
		? { required: Number(b.deposit_amount) || Number(dep?.amount_collected) || 0, collected: Number(dep?.amount_collected) || 0, late: Number(dep?.deducted_late_fee) || 0, damage: Number(dep?.deducted_damage) || 0, status: (dep?.status === "settled" ? "settled" : "collected") as "collected" | "settled" }
		: null;
	return {
		id: b.booking_number,
		cust: String(b.customer_id),
		branch: String(b.branch_id),
		items,
		booked: day(b.booking_date),
		pickup: day(b.pickup_date),
		ptime: "",
		ret: day(b.expected_return_date),
		actual: b.actual_return_date ? day(b.actual_return_date) : null,
		status: b.status,
		bulk: !!b.is_bulk,
		staff: b.assigned_staff_name ?? "",
		handledBy: b.handled_by_name ?? "",
		notes: b.notes ?? "",
		handovers,
		damages,
		history: (b.history ?? []).map((h: any) => [h.description, stamp(h.created_at), h.staff_name ?? ""] as [string, string, string]).reverse(),
		deposit,
		invoice: mapInvoice(b.invoice, invoiceDetail)
	};
}
