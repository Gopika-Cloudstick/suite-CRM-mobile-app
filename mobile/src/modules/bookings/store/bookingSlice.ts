import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { round2 } from "@/common/utils/discount";
import { nowStamp } from "@/common/utils/format";
import { chargesOf, lateFeeFor, type LateRules } from "../utils/bookingMath";
import type { Alteration, AlterationStatus, Booking, BookingFilters, BookingItem, Damage, Handover, Payment } from "../types/booking.types";

interface BookingState {
	bookings: Booking[];
	filters: BookingFilters;
	seq: number;
}

export const defaultFilters: BookingFilters = { pay: "", staff: "", dateBy: "booking", from: "", to: "", bulk: false, overdue: false, pending: false, branch: "", sort: "day" };

const initialState: BookingState = { bookings: [], filters: defaultFilters, seq: 1050 };

const find = (state: BookingState, id: string) => state.bookings.find((b) => b.id === id);
const log = (b: Booking, text: string, by: string) => b.history.push([text, nowStamp(), by]);

const bookingSlice = createSlice({
	name: "bookings",
	initialState,
	reducers: {
		bookingsLoaded(state, action: PayloadAction<Booking[]>) {
			// A refresh must not undo a verification that is waiting for its pickup handover.
			const verified = new Map(state.bookings.filter((b) => b.verified).map((b) => [b.id, b.verified]));
			state.bookings = action.payload.map((b) => (b.status === "ready_to_deliver" && verified.has(b.id) ? { ...b, verified: verified.get(b.id) } : b));
		},
		staffRenamed(state, action: PayloadAction<{ from: string; to: string }>) {
			state.bookings.forEach((b) => { if (b.staff === action.payload.from) b.staff = action.payload.to; });
		},
		setFilters(state, action: PayloadAction<BookingFilters>) {
			state.filters = action.payload;
		},
		bookingCreated(state, action: PayloadAction<Booking>) {
			state.bookings.unshift(action.payload);
			state.seq += 1;
		},
		bookingEdited(state, action: PayloadAction<{ id: string; pickup: string; ptime: string; ret: string; staff: string; notes: string; by: string; deposit?: number; reason?: string }>) {
			const { id, by, deposit, reason, ...rest } = action.payload;
			const b = find(state, id);
			if (!b) return;
			Object.assign(b, rest);
			if (deposit !== undefined && b.deposit) b.deposit.required = deposit;
			log(b, "Booking updated" + (reason ? ": " + reason : ""), by);
		},
		// The garments of a booking changed (price, accessories, exchange, added, removed): the invoice is billed again for them.
		// The discount stays but never exceeds the new subtotal; tax and the advance are worked out again from the new amounts.
		bookingItemsChanged(state, action: PayloadAction<{ id: string; items: BookingItem[]; sub: number; taxPct: number; advancePct: number; text: string; by: string }>) {
			const { id, items, sub, taxPct, advancePct, text, by } = action.payload;
			const b = find(state, id);
			if (!b) return;
			b.items = items;
			// A changed garment list invalidates any earlier verification: the new set must be scanned again.
			b.verified = undefined;
			const inv = b.invoice;
			if (inv && inv.status === "active") {
				inv.sub = sub;
				inv.discount = Math.min(inv.discount, sub);
				inv.tax = round2(((sub - inv.discount) * taxPct) / 100);
				inv.total = round2(sub - inv.discount + inv.tax);
				inv.advance = round2((inv.total * advancePct) / 100);
			}
			log(b, text, by);
		},
		// Cancelling: the invoice is cancelled (the rental advance is not refunded) and any security deposit collected is refunded in full.
		bookingCancelled(state, action: PayloadAction<{ id: string; reason: string; by: string; refund?: { amount: number; mode: string; bank: string } }>) {
			const b = find(state, action.payload.id);
			if (!b) return;
			b.status = "cancelled";
			if (b.invoice) b.invoice.status = "cancelled";
			if (b.invoice) { b.invoice.statusReason = action.payload.reason; b.invoice.statusBy = action.payload.by; b.invoice.statusAt = nowStamp(); }
			log(b, "Booking cancelled: " + action.payload.reason, action.payload.by);
			const refund = action.payload.refund;
			if (refund && b.deposit) {
				b.deposit.status = "refunded";
				log(b, `Security deposit of ₹${refund.amount} refunded (${refund.mode}${refund.bank ? ", " + refund.bank : ""})`, action.payload.by);
			}
		},
		markedReady(state, action: PayloadAction<{ id: string; by: string }>) {
			const b = find(state, action.payload.id);
			if (!b) return;
			b.status = "ready_to_deliver";
			log(b, "Marked ready to deliver", action.payload.by);
		},
		paymentAdded(state, action: PayloadAction<{ id: string; payment: Payment; label: string; by: string }>) {
			const b = find(state, action.payload.id);
			if (!b?.invoice) return;
			b.invoice.payments.push(action.payload.payment);
			log(b, action.payload.label, action.payload.by);
		},
		// Closing an invoice ends payments on it; cancelling goes through bookingCancelled, which cancels the booking too.
		invoiceClosed(state, action: PayloadAction<{ id: string; reason: string; by: string }>) {
			const b = find(state, action.payload.id);
			if (!b?.invoice || b.invoice.status !== "active") return;
			b.invoice.status = "closed";
			b.invoice.statusReason = action.payload.reason;
			b.invoice.statusBy = action.payload.by;
			b.invoice.statusAt = nowStamp();
			log(b, "Invoice " + b.invoice.no + " closed: " + action.payload.reason, action.payload.by);
		},
		invoiceNotesSet(state, action: PayloadAction<{ id: string; notes: string; by: string }>) {
			const b = find(state, action.payload.id);
			if (!b?.invoice || b.invoice.notes === action.payload.notes) return;
			b.invoice.notes = action.payload.notes;
			log(b, "Invoice " + b.invoice.no + " notes updated", action.payload.by);
		},
		// Only an invoice that is no longer active can be deleted, together with its payments.
		invoiceDeleted(state, action: PayloadAction<{ id: string; by: string }>) {
			const b = find(state, action.payload.id);
			if (!b?.invoice || b.invoice.status === "active") return;
			log(b, "Invoice " + b.invoice.no + " deleted", action.payload.by);
			b.invoice = null;
		},
		discountApplied(state, action: PayloadAction<{ id: string; amount: number; taxPct: number; advancePct?: number; by?: string }>) {
			const b = find(state, action.payload.id);
			const inv = b?.invoice;
			if (!b || !inv) return;
			inv.discount = round2(inv.discount + action.payload.amount);
			inv.tax = round2(((inv.sub - inv.discount) * action.payload.taxPct) / 100);
			inv.total = round2(inv.sub - inv.discount + inv.tax);
			// The advance follows the new total, and never asks for more than the bill.
			inv.advance = action.payload.advancePct !== undefined ? round2((inv.total * action.payload.advancePct) / 100) : Math.min(inv.advance, inv.total);
			log(b, `Discount of ₹${action.payload.amount} applied`, action.payload.by ?? "System");
		},
		handoverSaved(state, action: PayloadAction<{ id: string; handover: Handover }>) {
			const b = find(state, action.payload.id);
			if (!b) return;
			const h = { ...action.payload.handover, at: nowStamp() };
			const at = b.handovers.findIndex((x) => x.kind === h.kind);
			if (at >= 0) b.handovers[at] = h;
			else b.handovers.push(h);
			log(b, (h.kind === "pickup" ? "Pickup" : "Return") + " handover " + (at >= 0 ? "updated" : "recorded"), h.staff);
		},
		// The garments were scanned and checked. Nothing is delivered yet: that waits for the pickup handover.
		deliveryVerified(state, action: PayloadAction<{ id: string; deposit: number | null; via?: { mode: string; bank: string; ref: string }; by: string }>) {
			const b = find(state, action.payload.id);
			if (!b || b.status !== "ready_to_deliver") return;
			b.verified = { deposit: action.payload.deposit, via: action.payload.via };
			log(b, "Garments verified for pickup", action.payload.by);
		},
		verificationCleared(state, action: PayloadAction<string>) {
			const b = find(state, action.payload);
			if (b) b.verified = undefined;
		},
		delivered(state, action: PayloadAction<{ id: string; date: string; deposit: number | null; by: string; via?: { mode: string; bank: string; ref: string } }>) {
			const b = find(state, action.payload.id);
			if (!b) return;
			b.status = "delivered";
			b.verified = undefined;
			b.items.forEach((i) => { if (i.status !== "removed") { i.deliveredAt = action.payload.date; i.deliveredBy = action.payload.by; } });
			if (b.deposit && action.payload.deposit !== null) {
				const v = action.payload.via;
				b.deposit.collected = action.payload.deposit;
				if (v) b.deposit.collectedVia = v;
				log(b, `Security deposit of ₹${action.payload.deposit} collected${v ? " (" + v.mode + (v.bank || v.ref ? ", " + (v.bank || v.ref) : "") + ")" : ""}`, action.payload.by);
			}
			log(b, "Delivered to customer", action.payload.by);
		},
		garmentReturned(state, action: PayloadAction<{ id: string; gid: string; date: string; damage: Damage | null; late: LateRules; by: string; paid?: { amount: number; mode: string; reference: string }[] }>) {
			const { id, gid, date, damage, late, by, paid } = action.payload;
			const b = find(state, id);
			const it = b?.items.find((i) => i.gid === gid && i.status !== "removed");
			if (!b || !it || it.returnedAt) return;
			it.returnedAt = date;
			it.returnedBy = by;
			if (damage) {
				b.damages.push(damage);
				log(b, "Returned with damage or missing items", by);
			} else log(b, "Returned item", by);
			const dmg = b.damages.reduce((s, x) => s + x.repair + x.replace, 0);
			const last = b.items.every((i) => i.status === "removed" || i.returnedAt);
			const days = Math.max(0, Math.round((Date.parse(date) - Date.parse(b.ret)) / 864e5));
			const fee = lateFeeFor(days, late);
			// As on the server: the damage (and a late fee) goes on the invoice in full the moment it is known, and what is paid at the
			// return is a payment on that invoice. The security deposit is not used here; it is settled separately afterwards.
			if (b.invoice) {
				if (damage) b.invoice.damage = dmg;
				if (last || fee > (b.invoice.lateFee ?? 0)) { b.invoice.lateFee = fee; b.invoice.lateDays = days; }
				(paid ?? []).forEach((p) => b.invoice!.payments.push({ amt: p.amount, mode: p.mode, date, ref: p.reference, type: "payment", by, at: nowStamp() }));
			}
			if (last) {
				b.status = "returned";
				b.actual = date;
				log(b, "All garments returned", by);
			}
		},
		depositSettled(state, action: PayloadAction<{ id: string; by: string; mode?: string; bank?: string; ref?: string }>) {
			const b = find(state, action.payload.id);
			if (!b?.deposit) return;
			const d = b.deposit;
			const { by, mode = "cash", bank = "", ref = "" } = action.payload;
			// The late fee is recovered from the deposit first, then the damage; the rest goes back to the customer.
			// Only what is still unpaid is taken: what was paid at the return is not taken from the deposit again.
			const c = chargesOf(b);
			d.late = Math.min(d.collected, c.lateUnpaid);
			d.damage = Math.min(d.collected - d.late, c.damageUnpaid);
			const refund = Math.max(0, d.collected - d.late - d.damage);
			d.status = "settled";
			d.refund = { amount: refund, mode, bank, ref, at: nowStamp(), by };
			log(b, "Deposit settled" + (refund ? `, ₹${refund} refunded (${mode}${bank || ref ? ", " + (bank || ref) : ""})` : ", nothing left to refund"), by);
		},
		// Starting work or completing changes only the alteration chosen; the booking's other alterations keep their status.
		alterationTailorSet(state, action: PayloadAction<{ id: string; gid: string; index?: number; tailor: string; by: string }>) {
			const b = find(state, action.payload.id);
			const it = b?.items.find((i) => i.gid === action.payload.gid);
			const index = action.payload.index ?? 0;
			const a = index === 0 ? it?.alt : it?.more?.[index - 1];
			if (!b || !a || a.status === "completed" || a.tailor === action.payload.tailor) return;
			a.tailor = action.payload.tailor;
			log(b, `Tailor changed to ${action.payload.tailor}: ${a.loc}`, action.payload.by);
		},
		alterationStatusSet(state, action: PayloadAction<{ id: string; gid: string; index?: number; to: AlterationStatus; by: string }>) {
			const b = find(state, action.payload.id);
			const { gid, to, by } = action.payload;
			const index = action.payload.index ?? 0;
			if (!b) return;
			const move = (a: Alteration) => {
				(a.history ??= []).push([a.status, to, nowStamp(), by]);
				a.status = to;
				if (to === "completed") a.completedAt = nowStamp();
				log(b, `Alteration ${to === "completed" ? "completed" : "started"}: ${a.loc}`, by);
			};
			// Only the chosen alteration changes: starting work must not start the booking's other alterations.
			const it = b.items.find((i) => i.gid === gid);
			const a = index === 0 ? it?.alt : it?.more?.[index - 1];
			if (!a) return;
			if (to === "in_progress" ? a.status === "pending" : a.status !== "completed") move(a);
		},
		alterationSaved(state, action: PayloadAction<{ id: string; gid: string; index: number; alt: Pick<Alteration, "loc" | "req" | "desc" | "tailor" | "due">; by: string; reason?: string }>) {
			const b = find(state, action.payload.id);
			const it = b?.items.find((i) => i.gid === action.payload.gid);
			if (!b || !it) return;
			const { alt, index, by, reason } = action.payload;
			if (index < 0) {
				const fresh: Alteration = { ...alt, status: "pending", history: [] };
				if (!it.alt) it.alt = fresh;
				else (it.more ??= []).push(fresh);
				log(b, "Alteration added: " + alt.loc, by);
				return;
			}
			const cur = index === 0 ? it.alt : it.more?.[index - 1];
			if (!cur) return;
			const from = cur.tailor;
			Object.assign(cur, alt);
			log(b, "Alteration updated: " + alt.loc + (from !== alt.tailor ? `, tailor changed from ${from} to ${alt.tailor}${reason ? " (" + reason + ")" : ""}` : ""), by);
		},
		// Only an alteration nobody has started can be deleted.
		alterationDeleted(state, action: PayloadAction<{ id: string; gid: string; index: number; by: string }>) {
			const b = find(state, action.payload.id);
			const it = b?.items.find((i) => i.gid === action.payload.gid);
			if (!b || !it) return;
			const { index, by } = action.payload;
			const cur = index === 0 ? it.alt : it.more?.[index - 1];
			if (!cur || cur.status !== "pending") return;
			if (index === 0) {
				it.alt = it.more?.[0] ?? null;
				it.more = it.more?.slice(1);
			} else it.more = it.more!.filter((_, k) => k !== index - 1);
			log(b, "Alteration deleted: " + cur.loc, by);
		}
	}
});

export const { invoiceClosed, invoiceNotesSet, invoiceDeleted, staffRenamed, setFilters, bookingCreated, bookingEdited, bookingItemsChanged, bookingCancelled, markedReady, paymentAdded, discountApplied, handoverSaved, deliveryVerified, verificationCleared, delivered, garmentReturned, depositSettled, alterationTailorSet, alterationStatusSet, alterationSaved, alterationDeleted , bookingsLoaded } = bookingSlice.actions;
export default bookingSlice.reducer;
