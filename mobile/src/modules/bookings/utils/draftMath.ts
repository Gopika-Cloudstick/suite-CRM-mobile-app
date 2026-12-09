import { pinError } from "@/common/utils/pincode";
import type { Branch } from "@/modules/branches/types/branch.types";
import type { Garment } from "@/modules/inventory/types/inventory.types";
import type { AppSettings } from "@/modules/settings/types/settings.types";
import { TODAY, ID_RULES } from "@/common/config/appConfig";
import { discountPct, resolveDiscount, round2 } from "@/common/utils/discount";
import { money } from "@/common/utils/format";
import type { Booking, BookingDraft } from "../types/booking.types";
import { canBook, depositPctOf } from "./bookingMath";

export const emptyCustomer = () => ({ id: "", phone: "", name: "", email: "", address: "", city: "", pincode: "", idType: "", idNo: "" });

// An enquiry being converted brings its event day (used as the pickup and return day, never a day in the past) and a note.
export const newDraft = (branch: string, pref: { phone?: string; name?: string; enquiry?: string; notes?: string; event?: string } = {}): BookingDraft => ({
	branch,
	staff: "",
	pickup: pref.event && pref.event >= TODAY ? pref.event : TODAY,
	ptime: "",
	ret: pref.event && pref.event >= TODAY ? pref.event : TODAY,
	items: [],
	cust: { ...emptyCustomer(), phone: pref.phone ?? "", name: pref.name ?? "" },
	discMode: "percent",
	disc: "",
	discCat: "",
	discReason: "",
	discCare: "",
	deposit: "",
	pays: [{ amt: "", mode: "cash", bank: "", ref: "" }],
	notes: pref.notes ?? "",
	enquiry: pref.enquiry ?? ""
});

/**
 * The amounts of a booking being created.
 * `limit` is the discount (as a % of the subtotal) the signed-in person may give without approval. A discount above it is
 * NOT taken off the bill: `d` stays 0, and `pend` carries what was asked for, so the booking is created at full price and
 * the discount goes for approval, as on the website.
 */
export function nbTotals(d: BookingDraft, garments: Garment[], cfg: AppSettings, branch: Branch, limit: number = cfg.discountLimit) {
	const g = (id: string) => garments.find((x) => x.id === id)!;
	const rent = d.items.reduce((s, it) => s + g(it.gid).rent, 0);
	const acc = d.items.reduce((s, it) => s + it.acc.reduce((a, id) => a + (g(it.gid).acc.find((x) => x.id === id)?.price ?? 0), 0), 0);
	const sub = rent + acc;
	const want = resolveDiscount(sub, d.discMode, +d.disc || 0, cfg.tax);
	const over = discountPct(sub, want) > limit + 0.0001;
	const disc = over ? 0 : want;
	const base = round2(sub - disc);
	const tax = round2((base * cfg.tax) / 100);
	const total = round2(base + tax);
	const req = round2((total * cfg.advance) / 100);
	const paid = d.pays.reduce((s, p) => s + (+p.amt || 0), 0);
	// The security deposit is a share of the rent and accessories, before any discount or tax.
	const depPct = depositPctOf(branch, cfg);
	const depDefault = round2((sub * depPct) / 100);
	return { rent, acc, sub, want, d: disc, depPct, pend: over ? { pct: round2(discountPct(sub, want)), amount: want } : null, base, tax, total, req, paid, bal: Math.max(0, round2(total - paid)), depDefault };
}

export const isBulk = (d: BookingDraft, cfg: AppSettings) => cfg.bulkThreshold > 0 && d.items.length >= cfg.bulkThreshold;

/** Everything wrong with the customer step, by field, in the order the form lists them: all of it at once, not one message at a time. */
export function customerErrors(c: BookingDraft["cust"], cfg: AppSettings): Record<string, string> {
	const e: Record<string, string> = {};
	if (!/^[0-9]{10}$/.test(c.phone)) e.phone = c.phone ? "Phone number must be 10 digits" : "Enter a 10-digit phone number";
	if (!c.name.trim()) e.name = "Enter the customer name";
	if (!c.address.trim()) e.address = c.id ? "This customer has no saved address. Add it from the customer profile" : "Customer address is required";
	if (c.email && !/^[^ @]+@[^ @]+[.][^ @]+$/.test(c.email)) e.email = "Enter a valid email";
	const pe = pinError(c.pincode);
	if (pe) e.pincode = c.id && !c.pincode ? "This customer has no saved PIN code. Edit the customer to add it" : pe;
	if (cfg.requireId && !c.idType) e.idType = "ID proof is required for bookings";
	else if (c.idNo && !c.idType) e.idType = "Select the ID proof type";
	if (c.idType && c.idNo && !ID_RULES[c.idType].re.test(c.idNo)) e.idNo = c.idType + ": " + ID_RULES[c.idType].hint;
	return e;
}

/**
 * Every problem on a step, keyed by the field it belongs to, so the form can mark all of them at once and clear each mark as
 * soon as that field is valid. An empty object means the step is fine. Keys: branch, staff, items, pickup, ret (garments);
 * the customer field names (customer); loc:<alteration>, tailor, due (alterations); discount, discCat, discReason,
 * bank:<payment line>, paid (billing).
 */
export type StepErrors = Record<string, string>;

export function checkStep(step: number, d: BookingDraft, garments: Garment[], cfg: AppSettings, branch: Branch, limit: number = cfg.discountLimit, bookings: Booking[] = [], canSkipAdvance = false, stock: Record<string, number> = {}): StepErrors {
	const errs: StepErrors = {};
	const add = (k: string, m: string) => { if (!errs[k]) errs[k] = m; };
	if (step === 0) {
		if (!d.branch) add("branch", "Select a branch");
		// A bulk booking is handed to a staff member automatically, so no sales person has to be chosen for it.
		if (!d.staff && !isBulk(d, cfg)) add("staff", "Select a sales person");
		if (!d.items.length) add("items", "Add at least one garment");
		for (const it of d.items) {
			const g = garments.find((x) => x.id === it.gid);
			if (!g || g.branch !== d.branch || !canBook(g, d.pickup, d.ret, bookings, cfg.bufferDays)) add("items", (g?.name ?? "A chosen garment") + " is already booked for these dates. Change the dates or remove it");
		}
		const taken: Record<string, number> = {};
		for (const it of d.items) for (const a of it.acc) taken[a] = (taken[a] ?? 0) + 1;
		for (const id of Object.keys(taken)) if (stock[id] != null && taken[id] > stock[id]) {
			const nm = garments.flatMap((g) => g.acc).find((a) => a.id === id)?.name ?? "An accessory";
			add("items", nm + ": only " + stock[id] + " available, but " + taken[id] + " selected");
		}
		if (!d.pickup) add("pickup", "Select the pickup date");
		else if (d.pickup < TODAY) add("pickup", "Pickup date cannot be in the past");
		else if (d.ret < d.pickup) add("ret", "Return date must be on or after the pickup date");
		if (!d.ret && !errs.pickup) add("ret", "Select the return date");
	}
	if (step === 1) Object.entries(customerErrors(d.cust, cfg)).forEach(([k, m]) => { if (m) add(k, m); });
	if (step === 2) {
		// Tailor and completion date are shared by every alteration, so each is one field with one mark.
		const alteration = (a: { loc: string; tailor: string; due: string }, key: string) => {
			if (!a.loc.trim()) add("loc:" + key, "Enter the alteration location");
			if (!a.tailor) add("tailor", "Select a tailor");
			if (!a.due) add("due", "Enter the expected completion date");
			else if (a.due < TODAY) add("due", "Expected completion date cannot be in the past");
			else if (a.due > d.pickup) add("due", "Alteration must finish on or before the pickup date");
		};
		d.items.forEach((it, i) => {
			for (const [aid, a] of Object.entries(it.accAlt ?? {})) {
				if (!a.on || !it.acc.includes(aid)) continue;
				alteration(a, "acc:" + i + ":" + aid);
			}
			(it.extra ?? []).forEach((a, n) => { if (a.on) alteration(a, "extra:" + i + ":" + n); });
			if (it.alt.on) alteration(it.alt, "alt:" + i);
		});
	}
	if (step === 3) {
		const t = nbTotals(d, garments, cfg, branch, limit);
		if (d.discMode === "percent" && (+d.disc || 0) > 100) add("discount", "The discount cannot be more than 100%");
		else if (t.want > 0 && cfg.maxDiscountPct < 100 && discountPct(t.sub, t.want) > cfg.maxDiscountPct + 0.0001) add("discount", "A discount on one invoice cannot be more than " + cfg.maxDiscountPct + "%");
		// Both the category and a written reason are needed for any discount, including one that goes for approval.
		if (t.want > 0 && !d.discCat) add("discCat", "Select a discount reason category");
		if (t.want > 0 && !d.discReason.trim()) add("discReason", "Enter the reason for the discount");
		d.pays.forEach((p, i) => { if (+p.amt > 0 && p.mode !== "cash" && !p.bank) add("bank:" + i, "Select the bank"); });
		if (t.paid > t.total) add("paid", "Payments exceed the total to pay");
		else if (cfg.enforceAdvance && !canSkipAdvance && t.paid < t.req) add("paid", "Collect at least the required advance of " + money(t.req));
	}
	return errs;
}
