// Turns what the backend sends into the shapes the screens already use. Ids become strings; a booking is known by its
// booking number (BK-...), which is what staff read out, and the number the server needs is looked up in `bookingIds`.
import type { Reminder } from "@/modules/reminders/types/reminder.types";
import type { Transfer } from "@/modules/transfers/types/transfer.types";
import { cleanName } from "@/common/utils/format";
import { FILES_URL } from "./config";
import type { Branch, FinancialYear } from "@/modules/branches/types/branch.types";
import { PAY_MODES } from "@/common/config/appConfig";
import { PERMISSION_MODULES } from "@/modules/staff/demo/demo-staff";
import type { Product, Sale, SaleCategory, SalePayment } from "@/modules/sales/types/sale.types";
import type { Expense, ExpenseCategory } from "@/modules/expenses/types/expense.types";
import type { DiscountRequest } from "@/modules/invoices/types/discount.types";
import type { Alteration, Booking, BookingItem, Damage, Handover, Invoice, Payment } from "@/modules/bookings/types/booking.types";
import type { Enquiry, EnquiryStatus } from "@/modules/enquiries/types/enquiry.types";
import type { Customer } from "@/modules/customers/types/customer.types";
import type { Garment, AccessoryItem, Category, Movement, MovementType } from "@/modules/inventory/types/inventory.types";
import type { AppSettings } from "@/modules/settings/types/settings.types";
import type { PermissionMap, Role, SpecialKey, SpecialMap, Staff, StaffType } from "@/modules/staff/types/staff.types";

export const bookingIds = new Map<string, number>(); // booking number -> server id
export const itemIds = new Map<string, number>(); // `${booking number}|${garment id}` -> booking item id
export const alterationIds = new Map<string, number>(); // `${booking number}|${garment id}|${n}` -> alteration id
export const invoiceIds = new Map<string, number>(); // invoice number -> server id
export const categoryIds = new Map<string, number>(); // garment category name -> server id
export const apiBookingId = (no: string) => bookingIds.get(no);
// An accessory added in the app is on screen under a temporary id until the server answers; this maps it to the real id, so a
// write that mentions it (a garment, a booking) sends the right one.
export const accessoryAlias = new Map<string, string>();
export const numId = (id: string) => Number(accessoryAlias.get(id) ?? id);

const day = (s?: string | null) => (s ? String(s).slice(0, 10) : "");
// A staff id the server gave, or undefined when there is none (null, empty or 0 all mean "no one").
const personId = (v: unknown) => (Number(v) > 0 ? String(Number(v)) : undefined);
const stamp = (s?: string | null) => (s ? String(s).slice(0, 16).replace("T", " ") : "");
const file = (u?: string | null) => (u ? (/^(https?:|file:|data:)/.test(u) ? u : FILES_URL + (u.startsWith("/") ? "" : "/") + u) : undefined);
// The website shows a category picture for a garment with no photo of its own; the same files, so the app matches it.
const PICTURES = ["sherwani", "suit", "coat", "gown"];
const categoryPicture = (cat?: string): string | undefined => {
	const c = (cat ?? "").toLowerCase();
	const name = c.includes("dress") ? "gown" : PICTURES.find((p) => c.includes(p));
	return name ? FILES_URL + "/uploads/garment/placeholder/" + name + ".svg" : undefined;
};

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
	pincode: c.pincode ?? "",
	idType: c.id_proof_type ?? "",
	idNo: c.id_proof_number ?? "",
	idDoc: c.id_proof_url ? "ID proof" : undefined,
	type: c.is_sale_customer ? "sale" : "rental",
	branch: c.branch_id ? String(c.branch_id) : "",
	since: day(c.created_at),
	// The name when the server sends it; otherwise the id, which the screens turn into a name from the staff list.
	createdBy: c.created_by_name ? cleanName(c.created_by_name) : c.created_by ? String(c.created_by) : undefined,
	notes: Array.isArray(c.notes) ? c.notes.map((n: any) => [n.note ?? n.text ?? "", day(n.created_at), n.created_by_name ?? n.by] as [string, string, string?]) : []
});

export const mapCategory = (c: any): Category => {
	if (c.id != null) categoryIds.set(c.name, Number(c.id));
	return { name: c.name, active: c.is_active !== false, image: file(c.image_url) };
};

const ENQUIRY_STATUSES: EnquiryStatus[] = ["new", "followed_up", "interested", "converted", "lost", "cancelled"];
// An enquiry as the server sends it. The list leaves out the follow-up notes, so those come from the enquiry's own record (`detail`).
export const mapEnquiry = (e: any, detail?: any): Enquiry => {
	const d = detail ?? e;
	const type = e.enquiry_type === "event" ? "event" : "garment";
	return {
		id: String(e.id),
		code: e.enquiry_code ?? "",
		name: e.name ?? e.customer_name ?? "",
		phone: e.phone ?? e.customer_phone ?? "",
		type,
		branch: e.branch_id ? String(e.branch_id) : "",
		subject: (type === "garment" ? e.garment_name : "") || e.subject || "",
		event: day(e.event_date),
		source: e.source ?? "walk_in",
		cat: e.category_name ?? "",
		garment: e.garment_id ? String(e.garment_id) : undefined,
		date: day(e.required_date),
		qty: e.quantity ? Number(e.quantity) : "",
		status: ENQUIRY_STATUSES.includes(e.status) ? e.status : "new",
		notes: e.notes ?? "",
		by: cleanName(e.handled_by_name),
		received: day(e.created_at),
		followups: (Array.isArray(d.followups) ? d.followups : []).map((n: any) => [n.note ?? n.text ?? "", day(n.created_at), n.created_by_name ?? n.by] as [string, string, string?]),
		booking: e.booking_number ?? undefined
	};
};
export const mapAccessory = (a: any): AccessoryItem => ({ id: String(a.id), name: a.name, price: Number(a.rental_price) || 0, quantity: Number(a.quantity ?? a.total_quantity) || 0, available: a.available != null ? Number(a.available) : a.quantity != null ? Number(a.quantity) : undefined, active: a.is_active !== false, image: file(a.image_url), branch: a.branch_id != null ? String(a.branch_id) : undefined });

const MOVE_TYPES: MovementType[] = ["stock_in", "stock_out", "retired", "transfer_out", "transfer_in", "inspection_result", "status_change", "damaged", "repair_started", "repaired", "written_off"];
// One row of the server stock-movement history (what the website shows under Inventory > Movements).
export const mapMovement = (m: any): Movement => ({
	id: "m" + m.id,
	gid: String(m.garment_id),
	at: stamp(m.created_at),
	type: MOVE_TYPES.includes(m.movement_type) ? m.movement_type : "status_change",
	from: m.from_status || undefined,
	to: m.to_status || undefined,
	branch: String(m.branch_id ?? ""),
	by: m.staff_name || "System",
	note: m.note ?? ""
});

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
	shown: file(g.image_url) ?? categoryPicture(g.category_name ?? g.category?.name),
	home: g.home_branch_id && g.home_branch_id !== g.branch_id ? String(g.home_branch_id) : undefined
});

const STAFF_TYPES = ["sales", "tailor", "manager", "accountant"];
export const mapStaff = (s: any): Staff => ({
	id: String(s.id),
	name: cleanName(s.name),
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
export const MODULE_NAMES: Record<string, string> = { Sale: "Sales", "Stock Transfer": "Stock transfer", "Financial Year": "Financial year", "Role And Permission": "Role", "Customer Locations": "Customer Location" };
export const SPECIALS: Record<string, SpecialKey> = { can_delete_invoice: "delete_invoice", can_backdate_invoice: "backdate_invoice", can_skip_advance: "skip_advance", can_custom_invoice_number: "custom_invoice_number", can_backdate_return: "backdate_return", can_approve_discount: "approve_discount", can_authorize_booking_removal: "authorize_booking_removal", can_approve_repair: "approve_repair", can_override_early_delivery: "override_early_delivery" };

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
	// A switch follows the permission's own name, not the group the server filed it under (a module whose group is spelled or placed
	// differently would otherwise read as off even though the role has it).
	const flat: [string, boolean][] = Object.values(byModule ?? {}).flatMap((keys) => Object.entries(keys ?? {}).map(([k, v]): [string, boolean] => [normName(k), !!v]));
	PERMISSION_MODULES.forEach((m) => {
		(["view", "change"] as const).forEach((kind) => {
			const hits = flat.filter(([n]) => nameIsSwitch(m, kind, n));
			if (hits.length) perms[roleId][m] = { ...(perms[roleId][m] ?? { view: false, change: false }), [kind]: hits.some(([, on]) => on) };
		});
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
		slabs = (Array.isArray(raw) ? raw : []).map((x: any) => ({ from: Number(x.from ?? x.from_day ?? x.from_days ?? 0), to: Number(x.to ?? x.to_day ?? x.to_days ?? 0), amount: Number(x.amount ?? x.fee ?? 0) }));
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
	status: a.status === "completed" ? "completed" : a.status === "pending" ? "pending" : "in_progress",
	completedAt: a.completed_at ? stamp(a.completed_at) : undefined
});

export function mapInvoice(inv: any, detail?: any): Invoice | null {
	if (!inv) return null;
	invoiceIds.set(inv.invoice_number, inv.id);
	// A booking's own invoice summary does not carry the late fee and damage; the invoice record does (and its total includes them).
	const late = Number(detail?.late_fee_amount ?? inv.late_fee_amount ?? 0);
	const dmg = Number(detail?.damage_amount ?? inv.damage_amount ?? 0);
	// Like the server's "paid": money in on the invoice, not the security deposit taken or given back or a sale's payment.
	const payments: Payment[] = (detail?.payments ?? [])
		.filter((p: any) => p.direction !== "out" && !["deposit", "deposit_refund", "sale"].includes(p.payment_type))
		.map((p: any) => ({ amt: Number(p.amount), mode: p.mode, date: day(p.paid_at), ref: p.reference ?? "", type: p.payment_type === "advance" ? "advance" : "payment", by: p.staff_name, at: stamp(p.paid_at) }));
	// Money paid back on the invoice itself (never the security deposit), kept apart so "paid" above stays as it was.
	const refunds: Payment[] = (detail?.payments ?? [])
		.filter((p: any) => p.direction === "out" && !["deposit", "deposit_refund", "sale"].includes(p.payment_type))
		.map((p: any) => ({ amt: Number(p.amount) || 0, mode: p.mode, date: day(p.paid_at), ref: p.reference ?? "", by: p.staff_name, at: stamp(p.paid_at) }));
	return {
		no: inv.invoice_number,
		status: inv.status,
		sub: Number(inv.subtotal ?? 0),
		discount: Number(inv.discount_amount ?? 0),
		tax: Number(inv.tax_amount ?? 0),
		total: Math.max(0, Number(inv.total_amount ?? 0) - late - dmg),
		advance: Number(inv.advance_required ?? inv.advance_amount ?? 0),
		// The booking's own invoice summary can leave the billing date out; the invoice record has it.
		date: day(inv.billing_date || detail?.billing_date || inv.created_at || detail?.created_at),
		payments,
		refunds: refunds.length ? refunds : undefined,
		lateFee: late || undefined,
		damage: dmg || undefined,
		notes: detail?.notes ?? undefined
	};
}

/**
 * Alterations as the server lists them on their own (the list the website's Alterations page reads). A role such as Tailoring may
 * view Alterations without being allowed to view Bookings, Garments or Customers, so the booking list comes back empty for it and
 * the alterations would never show. For every booking number the booking list did not give, this builds that booking (with only
 * what the alteration rows say), plus a garment and a customer to show beside it. Nothing here replaces a record the app already
 * has from its own list, so a role that can see everything gets exactly what it got before.
 */
export function bookingsFromAlterations(rows: any[], known: { bookings: Set<string>; garments: Set<string>; customers: Set<string> }, fallbackBranch: string) {
	const bookings: Booking[] = [];
	const garments: Garment[] = [];
	const customers: Customer[] = [];
	const byBooking = new Map<string, any[]>();
	for (const r of [...rows].sort((a, b) => Number(a.id) - Number(b.id))) {
		if (!r?.booking_number || known.bookings.has(r.booking_number)) continue;
		byBooking.set(r.booking_number, [...(byBooking.get(r.booking_number) ?? []), r]);
	}
	for (const [no, list] of byBooking) {
		const first = list[0];
		const branch = first.branch_id != null ? String(first.branch_id) : fallbackBranch;
		const cust = first.customer_id != null ? String(first.customer_id) : "c-" + no;
		if (first.booking_id != null) bookingIds.set(no, Number(first.booking_id));
		if (!known.customers.has(cust) && !customers.some((c) => c.id === cust)) {
			customers.push({ id: cust, code: "", name: first.customer_name ?? "", phone: first.customer_phone ?? "", email: "", city: "", address: "", pincode: "", idType: "", idNo: "", type: "rental", branch, since: "", notes: [] });
		}
		const byItem = new Map<string, any[]>();
		for (const r of list) byItem.set(String(r.booking_item_id), [...(byItem.get(String(r.booking_item_id)) ?? []), r]);
		const items: BookingItem[] = [...byItem.entries()].map(([itemId, alts]) => {
			const a0 = alts[0];
			const gid = a0.garment_id != null ? String(a0.garment_id) : "i-" + itemId;
			itemIds.set(`${no}|${gid}`, Number(itemId));
			alts.forEach((a, n) => alterationIds.set(`${no}|${gid}|${n}`, a.id));
			if (!known.garments.has(gid) && !garments.some((g) => g.id === gid)) {
				// Not stock the role can see: it only gives the alteration a name, so it stays out of every stock list (inactive).
				garments.push({ id: gid, bc: a0.garment_barcode ?? "", name: a0.garment_name ?? "Garment", cat: "", brand: "", size: "", color: "", branch, status: "booked", rents: 0, rent: 0, cost: 0, grade: "A", bought: "", hex: colorHex(""), acc: [], desc: "", active: false, shown: undefined, home: undefined } as Garment);
			}
			const mine = alts.map(mapAlteration);
			return { gid, acc: [], alt: mine[0] ?? null, more: mine.length > 1 ? mine.slice(1) : undefined, deliveredAt: null, returnedAt: null, status: "active" } as BookingItem;
		});
		bookings.push({
			id: no, cust, branch, items,
			booked: day(first.booking_date), pickup: day(first.pickup_date), ptime: "", ret: day(first.expected_return_date), actual: null,
			status: (first.booking_status ?? "booked") as Booking["status"], bulk: false, staff: "", handledBy: "", notes: "",
			handovers: [], damages: [], history: [], deposit: null, invoice: null
		});
	}
	return { bookings, garments, customers };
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
			verifiedAt: it.delivery_verified_at ? stamp(it.delivery_verified_at) : null,
			returnedAt: it.returned_at ? stamp(it.returned_at) : null,
			status: it.status === "removed" ? "removed" : "active",
			deliveredBy: it.delivered_by_name || undefined,
			returnedBy: it.returned_by_name || undefined,
			price: it.list_price && Number(it.rent_price) !== Number(it.list_price) ? Number(it.rent_price) : undefined
		} as BookingItem;
	});
	const handovers: Handover[] = (b.handovers ?? []).map((h: any) => ({ kind: h.kind, name: h.person_name ?? "", phone: h.person_phone ?? "", self: !!h.is_customer, idOk: !!h.id_verified, notes: h.notes ?? "", staff: h.staff_name ?? "", at: stamp(h.created_at) }));
	const damages: Damage[] = (b.damages ?? []).map((d: any) => ({ gid: String(d.garment_id), desc: d.description ?? "", missing: d.missing_items ?? "", repair: Number(d.repair_cost) || 0, replace: Number(d.replacement_cost) || 0, photos: (d.photos ?? []).map((p: any) => file(typeof p === "string" ? p : p?.url ?? p?.image_url ?? p?.file_url ?? p?.photo_url ?? p?.path)).filter(Boolean) as string[] }));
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
		staffId: personId(b.assigned_staff_id),
		handledBy: b.handled_by_name ?? "",
		notes: b.notes ?? "",
		handovers,
		damages,
		history: (b.history ?? []).map((h: any) => [h.description, stamp(h.created_at), h.staff_name ?? ""] as [string, string, string]).reverse(),
		deposit,
		invoice: mapInvoice(b.invoice, invoiceDetail),
		// As on the website: garments the server has scanned and verified, still waiting for the pickup handover.
		verified: b.status === "ready_to_deliver" && items.some((i) => i.status !== "removed" && i.verifiedAt) ? { deposit: null } : undefined
	};
}

// Only a request the server calls "pending" is pending (the same test the website's pending filter makes); a missing or unknown status is never
// counted as pending, so the pending count cannot be higher than the website's.
const discountStatus = (raw: unknown): DiscountRequest["status"] => {
	const v = String(raw ?? "").trim().toLowerCase();
	return v === "pending" ? "pending" : v === "approved" ? "approved" : "rejected";
};
export const mapDiscount = (d: any): DiscountRequest => ({
	id: String(d.id),
	invoice: d.invoice_number ?? "",
	cust: d.customer_name ?? "",
	pct: Number(d.percent) || 0,
	amount: Number(d.amount) || 0,
	type: d.discount_type === "amount" ? "amount" : "percent",
	by: d.requested_by_name ?? "",
	role: d.requested_by_role ?? "",
	limit: Number(d.staff_max_percent) || 0,
	category: d.reason_category ?? "",
	reason: d.reason ?? "",
	careOf: d.care_of ?? "",
	at: stamp(d.created_at),
	// Only a request the server calls pending is pending; anything else that is not approved (rejected, cancelled, expired ...) is decided.
	status: discountStatus(d.status),
	decidedBy: d.decided_by_name || d.approved_by_name || undefined,
	decidedOn: d.decided_at ? stamp(d.decided_at) : undefined,
	note: d.decision_note || undefined
});

// ---- Expenses ----
export const expenseCatIds = new Map<string, number>(); // expense category name -> server id
export const voucherIds = new Map<string, number>(); // expense id -> voucher id
export const mapExpenseCategory = (c: any): ExpenseCategory => {
	expenseCatIds.set(c.name, c.id);
	return { name: c.name, active: c.is_active !== false };
};
export const mapExpense = (e: any, v?: any): Expense => {
	if (e.voucher_id) voucherIds.set(String(e.id), e.voucher_id);
	return {
		id: String(e.id),
		code: "EXP-" + String(e.id).padStart(4, "0"),
		date: day(e.expense_date),
		cat: e.category_name ?? "",
		amount: Number(e.amount) || 0,
		mode: e.payment_mode ?? "cash",
		bank: e.bank_name ?? "",
		branch: String(e.branch_id ?? ""),
		notes: e.notes ?? "",
		description: e.description ?? "",
		voucher: e.voucher_id
			? { no: e.voucher_number ?? v?.voucher_number ?? "", date: day(v?.voucher_date ?? e.voucher_date), by: v?.authorized_by_name ?? "", details: v?.payment_details ?? "", receipt: v?.receipt_url ? String(v.receipt_url).split("/").pop() : undefined }
			: null
	};
};

// ---- Sales ----
export const saleCatIds = new Map<string, number>(); // sale category name -> server id
export const mapSaleCategory = (c: any): SaleCategory => {
	saleCatIds.set(c.name, Number(c.id));
	return { name: c.name, active: c.is_active !== false, image: file(c.image_url) };
};
export const mapProduct = (p: any): Product => ({
	id: String(p.id),
	sku: p.sku ?? p.product_sku ?? "",
	name: p.name,
	cat: p.category_name ?? "",
	brand: p.brand ?? "",
	size: p.size ?? "",
	color: p.color ?? "",
	cost: Number(p.cost_price) || 0,
	price: Number(p.sale_price) || 0,
	stock: Number(p.quantity ?? p.stock_quantity ?? p.stock) || 0,
	branch: String(p.branch_id ?? ""),
	active: p.is_active !== false,
	image: file(p.image_url),
	created: day(p.created_at)
});
const modeName = (m?: string) => PAY_MODES.find(([k]) => k === m)?.[1] ?? (m ? m.replace(/_/g, " ").replace(/^./, (x) => x.toUpperCase()) : "Cash");
// A sale as the server sends it. The list leaves out the lines and payments, so those come from the sale's own record (`d`).
export const mapSale = (s: any, d?: any): Sale => {
	const x = d ?? s;
	const pays: any[] = x.payments ?? [];
	const toPay = (p: any): SalePayment => ({ mode: modeName(p.mode), amt: Number(p.amount) || 0, bank: p.bank_name || undefined, ref: p.reference || undefined, at: day(p.paid_at) });
	const total = Number(x.total_amount) || 0;
	return {
		id: String(s.id),
		branch: String(s.branch_id ?? x.branch?.id ?? ""),
		date: day(x.sale_date),
		cust: x.customer_name || "Walk-in",
		phone: x.customer_phone || undefined,
		staff: x.staff_name ?? x.created_by_name ?? "",
		staffId: personId(x.staff_id ?? s.staff_id),
		items: (x.items ?? []).map((i: any) => [i.name ?? i.product_name ?? "", Number(i.quantity) || 0, Number(i.unit_price) || 0, i.sale_product_id != null ? String(i.sale_product_id) : undefined, file(i.image_url)] as [string, number, number, string?, string?]),
		mode: pays.filter((p) => p.direction !== "out").length > 1 ? "Split" : modeName(x.payment_mode),
		status: x.status === "cancelled" ? "cancelled" : "completed",
		notes: x.notes ?? "",
		discount: Number(x.discount_amount) || 0,
		taxPct: Number(x.tax_percent) || 0,
		tax: Number(x.tax_amount) || 0,
		total,
		payments: pays.filter((p) => p.direction !== "out").map(toPay),
		cancelReason: x.cancel_reason || undefined,
		cancelledAt: x.cancelled_at ? day(x.cancelled_at) : undefined,
		refunds: pays.filter((p) => p.direction === "out").map(toPay)
	};
};

// ---- Stock transfers ----
const TRANSFER_STATUS = ["scheduled", "active", "completed", "returned", "cancelled"];
// A transfer as the server sends it. Garment transfers and product transfers are two lists, so an id starts with g or p.
export const mapTransfer = (t: any, kind: "garment" | "product"): Transfer => {
	const qty = kind === "garment" ? 1 : Number(t.quantity) || 0;
	const out = t.outstanding != null ? Number(t.outstanding) : qty - (Number(t.returned_quantity) || 0);
	const raw = String(t.status ?? "").toLowerCase();
	const status = (raw === "voided" || raw === "void" ? "cancelled" : TRANSFER_STATUS.includes(raw) ? raw : "active") as Transfer["status"];
	return {
		id: (kind === "garment" ? "g" : "p") + t.id,
		kind,
		name: (kind === "garment" ? t.garment_name : t.product_name) ?? "",
		code: (kind === "garment" ? t.barcode ?? t.garment_barcode : t.product_sku ?? t.sku) ?? "",
		garment: kind === "garment" && t.garment_id != null ? String(t.garment_id) : undefined,
		from: t.from_branch_name ?? "",
		to: t.to_branch_name ?? "",
		type: t.transfer_type === "permanent" ? "permanent" : "temporary",
		date: day(t.transfer_date),
		expected: day(t.expected_return_date),
		returned: day(t.returned_date ?? t.returned_at),
		note: t.note ?? "",
		by: t.created_by_name ?? t.staff_name ?? "",
		status,
		qty,
		returnedQty: kind === "garment" ? (status === "returned" ? 1 : 0) : Math.max(0, qty - out)
	};
};

// ---- Reminders ----
const REMINDER_TYPES = ["overdue", "pickup", "return_due", "follow_up"];
export const reminderLinks = new Map<string, string>(); // reminder id -> the WhatsApp link the server made
export const mapReminder = (r: any): Reminder => {
	if (r.whatsapp_link) reminderLinks.set(String(r.id), r.whatsapp_link);
	return {
		id: String(r.id),
		type: (REMINDER_TYPES.includes(r.reminder_type) ? r.reminder_type : "follow_up") as Reminder["type"],
		channel: r.channel === "email" ? "email" : "whatsapp",
		status: (["pending", "sent", "skipped", "failed"].includes(r.status) ? r.status : "pending") as Reminder["status"],
		booking: r.booking_number ?? "",
		to: r.customer_name ?? r.recipient ?? r.recipient_name ?? "",
		msg: r.message ?? "",
		on: day(r.scheduled_for)
	};
};

// ---- Financial years, role permissions, settings ----
export const mapYear = (y: any): FinancialYear => ({ id: String(y.id), label: y.label ?? "", start: day(y.start_date), end: day(y.end_date), locked: !!y.is_locked });

// The settings exactly as the server holds them: a save sends all of them back with the changed ones replaced.
let rawSettings: Record<string, string> = {};
export const setRawSettings = (s: Record<string, string>) => { rawSettings = { ...s }; };
export const getRawSettings = () => rawSettings;

// Every permission of one role, as the server lists them by module. `ids` remembers which server permission each switch is.
export const permissionIds = new Map<string, number[]>(); // `${role}|${module}|view|change` or `${role}|special|${key}` -> permission ids
const SPECIAL_BY_KEY = Object.fromEntries(Object.entries(SPECIALS).map(([k, v]) => [v, k])) as Record<SpecialKey, string>;
export const specialPermissionName = (key: SpecialKey) => SPECIAL_BY_KEY[key];
// Every permission the server listed for a role, by its own name (can_view_booking -> id). Switches that cannot be matched by module
// group are still found through these names, so a switch never depends on how the server happens to group or spell a module.
const permissionNameIds = new Map<string, number>(); // `${role}|${permission name}` -> permission id
// The same ids without the role: a permission has one id for every role, so a role whose own list lacks it (a new role, a partial list)
// can still be switched by the id learned from any other role.
const permissionCatalog = new Map<string, number>(); // permission name -> permission id
const normName = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const stem = (s: string) => normName(s).split("_").map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w)).join("_");
const MODULE_ALIASES: Record<string, string[]> = { Role: ["role_and_permission", "role_permission", "role"], Sales: ["sale", "sales"], Setting: ["setting", "settings"], "Stock transfer": ["stock_transfer", "transfer"], "Financial year": ["financial_year", "year"], "Customer Location": ["customer_location", "customer_locations", "location", "locations"] };

// Modules the server may name in its own way (for example "can_view_customer_locations_page"): any permission whose name holds the
// keyword is that module's switch. view = anything that is not a change/edit permission.
const MODULE_KEYWORD: Record<string, string> = { "Customer Location": "location" };
const WRITE_WORD = /(^|_)(change|edit|update|manage|add|create|delete)(_|$)/;
/** True when permission name `n` (normalised) is the `kind` switch of `module`. */
function nameIsSwitch(module: string, kind: "view" | "change", n: string): boolean {
	const head = `can_${kind}_`;
	if (n.startsWith(head)) {
		const wanted = new Set([module, ...(MODULE_ALIASES[module] ?? [])].map(stem));
		if (wanted.has(stem(n.slice(head.length)))) return true;
	}
	const kw = MODULE_KEYWORD[module];
	if (!kw || !n.includes(kw)) return false;
	return kind === "change" ? WRITE_WORD.test(n) : !WRITE_WORD.test(n);
}

/** The server permission ids behind a module's view / change switch for a role, or [] when the server has none by any known name. */
export function findModulePermissionIds(roleId: string, module: string, kind: "view" | "change"): number[] {
	const exact = permissionIds.get(`${roleId}|${module}|${kind}`);
	if (exact?.length) return exact;
	const prefix = `${roleId}|`;
	const ids: number[] = [];
	permissionNameIds.forEach((id, k) => { if (k.startsWith(prefix) && nameIsSwitch(module, kind, k.slice(prefix.length))) ids.push(id); });
	if (ids.length) return ids;
	permissionCatalog.forEach((id, name) => { if (nameIsSwitch(module, kind, name)) ids.push(id); });
	return ids;
}
export const findSpecialPermissionIds = (roleId: string, key: SpecialKey): number[] => {
	const exact = permissionIds.get(`${roleId}|special|${key}`);
	if (exact?.length) return exact;
	const id = permissionNameIds.get(`${roleId}|${SPECIAL_BY_KEY[key]}`) ?? permissionCatalog.get(SPECIAL_BY_KEY[key]);
	return id != null ? [id] : [];
};

// Roles whose switches were read from the Roles & Permissions list. A background refresh must not overwrite those with the
// signed-in person's own (differently shaped) permission read, or switches would move on their own.
const rolesRead = new Set<string>();
export const roleWasRead = (roleId: string) => rolesRead.has(roleId);

/** A server permission that is none of the app's module switches or extra permissions: it gets a switch of its own. */
export interface ExtraPermission { name: string; module: string }
const groupModule = (group: string) => { const n = group.replace(/_Management$/, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()); return MODULE_NAMES[n] ?? n; };
const namedSwitch = (key: string) => PERMISSION_MODULES.some((m) => nameIsSwitch(m, "view", key) || nameIsSwitch(m, "change", key));
export const extraPermissionId = (roleId: string, name: string): number[] => {
	const id = permissionNameIds.get(`${roleId}|${name}`) ?? permissionCatalog.get(name);
	return id != null ? [id] : [];
};

export function mapRolePermissions(roleId: string, data: Record<string, any[]>) {
	rolesRead.add(roleId);
	// A module switch whose permission the server names in a known way is that permission alone. Only a module the server names in
	// no known way falls back to every view/change permission of its group, as before.
	const allKeys = Object.values(data ?? {}).flatMap((list: any) => (list ?? []).map((p: any) => normName(String(p.permissions?.name ?? p.name ?? ""))));
	const hasNamed = (m: string, kind: "view" | "change") => allKeys.some((k) => nameIsSwitch(m, kind, k));
	const byModule: Record<string, Record<string, boolean>> = {};
	const extra: Record<string, boolean> = {};
	const catalog: ExtraPermission[] = [];
	Object.entries(data ?? {}).forEach(([group, list]) => {
		byModule[group] = {};
		const name = groupModule(group);
		(list ?? []).forEach((p: any) => {
			const key = normName(String(p.permissions?.name ?? p.name ?? ""));
			const pid = Number(p.permission_id ?? p.permissions?.id ?? p.id);
			if (!key) return;
			const kind = key.startsWith("can_view_") ? "view" : key.startsWith("can_change_") ? "change" : SPECIALS[key] ? "special|" + SPECIALS[key] : "";
			const claimed = !!SPECIALS[key] || namedSwitch(key) || ((kind === "view" || kind === "change") && PERMISSION_MODULES.includes(name) && !hasNamed(name, kind));
			if (!claimed) {
				extra[key] = !!p.permission;
				catalog.push({ name: key, module: name });
			} else byModule[group][key] = !!p.permission;
			if (!Number.isFinite(pid)) return;
			permissionNameIds.set(`${roleId}|${key}`, pid);
			permissionCatalog.set(key, pid);
			if (!kind || !claimed) return;
			// A permission known by name belongs to the module its name says, even when the server files it under another group.
			const owner = kind === "view" || kind === "change" ? PERMISSION_MODULES.find((m) => nameIsSwitch(m, kind, key)) ?? name : name;
			const k = kind.startsWith("special") ? `${roleId}|${kind}` : `${roleId}|${owner}|${kind}`;
			permissionIds.set(k, [...(permissionIds.get(k) ?? []).filter((i) => i !== pid), pid]);
		});
	});
	const mapped = { ...mapPermissions(roleId, byModule), extra, catalog };
	// The switch a person sees must follow the permission's own name, not how the server groups it: a module whose server group is
	// spelled differently would otherwise read back as off even though the server saved it.
	const flat: [string, boolean][] = Object.values(data ?? {}).flatMap((list: any) => (list ?? []).map((p: any): [string, boolean] => [normName(String(p.permissions?.name ?? p.name ?? "")), !!p.permission]));
	PERMISSION_MODULES.forEach((m) => {
		(["view", "change"] as const).forEach((kind) => {
			const hits = flat.filter(([n]) => nameIsSwitch(m, kind, n));
			if (!hits.length) return;
			mapped.perms[roleId][m] = { ...(mapped.perms[roleId][m] ?? { view: false, change: false }), [kind]: hits.some(([, on]) => on) };
		});
	});
	return mapped;
}
