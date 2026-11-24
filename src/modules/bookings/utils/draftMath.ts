import type { Branch } from "@/modules/branches/types/branch.types";
import type { Garment } from "@/modules/inventory/types/inventory.types";
import type { AppSettings } from "@/modules/settings/types/settings.types";
import { TODAY, ID_RULES } from "@/common/config/appConfig";
import { money } from "@/common/utils/format";
import type { BookingDraft } from "../types/booking.types";

export const emptyCustomer = () => ({ id: "", phone: "", name: "", email: "", address: "", city: "", idType: "", idNo: "" });

export const newDraft = (branch: string, pref: { phone?: string; name?: string; enquiry?: string } = {}): BookingDraft => ({
	branch,
	staff: "",
	pickup: TODAY,
	ptime: "",
	ret: TODAY,
	items: [],
	cust: { ...emptyCustomer(), phone: pref.phone ?? "", name: pref.name ?? "" },
	discMode: "percent",
	disc: "",
	discCat: "",
	discReason: "",
	deposit: "",
	pays: [{ amt: "", mode: "cash", bank: "", ref: "" }],
	notes: "",
	enquiry: pref.enquiry ?? ""
});

export function nbTotals(d: BookingDraft, garments: Garment[], cfg: AppSettings, branch: Branch) {
	const g = (id: string) => garments.find((x) => x.id === id)!;
	const rent = d.items.reduce((s, it) => s + g(it.gid).rent, 0);
	const acc = d.items.reduce((s, it) => s + it.acc.reduce((a, id) => a + (g(it.gid).acc.find((x) => x.id === id)?.price ?? 0), 0), 0);
	const sub = rent + acc;
	const disc = d.discMode === "percent" ? (sub * (+d.disc || 0)) / 100 : Math.min(+d.disc || 0, sub);
	const base = sub - disc;
	const tax = Math.round(base * cfg.tax) / 100;
	const total = base + tax;
	const req = Math.round(total * cfg.advance) / 100;
	const paid = d.pays.reduce((s, p) => s + (+p.amt || 0), 0);
	const depDefault = branch.deposit && cfg.deposit ? Math.round(rent * cfg.depositPct) / 100 : 0;
	return { rent, acc, sub, d: disc, base, tax, total, req, paid, bal: Math.max(0, total - paid), depDefault };
}

export function checkStep(step: number, d: BookingDraft, garments: Garment[], cfg: AppSettings, branch: Branch): string {
	if (step === 0) {
		if (!d.branch) return "Select a branch";
		if (!d.staff) return "Select a sales person";
		if (!d.items.length) return "Add at least one garment";
		if (!d.pickup) return "Select the pickup date";
		if (d.pickup < TODAY) return "Pickup date cannot be in the past";
		if (d.ret < d.pickup) return "Return date must be on or after the pickup date";
	}
	if (step === 1) {
		const c = d.cust;
		if (!/^\d{10}$/.test(c.phone)) return "Enter a 10-digit phone number";
		if (!c.name.trim()) return "Enter the customer name";
		if (c.email && !/^\S+@\S+\.\S+$/.test(c.email)) return "Enter a valid email";
		if (cfg.requireId && !c.idType) return "ID proof is required for bookings";
		if (c.idType && c.idNo && !ID_RULES[c.idType].re.test(c.idNo)) return c.idType + ": " + ID_RULES[c.idType].hint;
	}
	if (step === 2) {
		for (const it of d.items) {
			if (!it.alt.on) continue;
			const name = garments.find((g) => g.id === it.gid)?.name ?? "";
			if (!it.alt.loc.trim()) return "Enter the alteration location for " + name;
			if (!it.alt.tailor) return "Select a tailor for " + name;
			if (!it.alt.due) return "Enter the expected completion date";
			if (it.alt.due > d.pickup) return "Alteration must finish on or before the pickup date";
		}
	}
	if (step === 3) {
		const t = nbTotals(d, garments, cfg, branch);
		if (t.d > 0 && !d.discCat) return "Select a discount reason category";
		if (d.pays.some((p) => +p.amt > 0 && p.mode !== "cash" && !p.bank)) return "Select the bank for each card, UPI or bank transfer payment (or change the mode to cash)";
		if (t.paid > t.total) return "Payments exceed the total to pay";
		if (cfg.enforceAdvance && t.paid < t.req) return "Collect at least the required advance of " + money(t.req);
	}
	return "";
}
