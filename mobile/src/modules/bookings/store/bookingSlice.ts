import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { round2 } from "@/common/utils/discount";
import { nowStamp } from "@/common/utils/format";
import { demoBookings } from "../demo/demo-bookings";
import type { AlterationStatus, Booking, BookingFilters, BookingItem, Damage, Handover, Payment } from "../types/booking.types";

interface BookingState {
	bookings: Booking[];
	filters: BookingFilters;
	seq: number;
}

export const defaultFilters: BookingFilters = { pay: "", staff: "", dateBy: "booking", from: "", to: "", bulk: false, overdue: false, pending: false, sort: "day" };

const initialState: BookingState = { bookings: demoBookings, filters: defaultFilters, seq: 1050 };

const find = (state: BookingState, id: string) => state.bookings.find((b) => b.id === id);
const log = (b: Booking, text: string, by: string) => b.history.push([text, nowStamp(), by]);

const bookingSlice = createSlice({
	name: "bookings",
	initialState,
	reducers: {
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
			b.handovers.push(action.payload.handover);
			log(b, (action.payload.handover.kind === "pickup" ? "Pickup" : "Return") + " handover recorded", action.payload.handover.staff);
		},
		delivered(state, action: PayloadAction<{ id: string; date: string; deposit: number | null; by: string }>) {
			const b = find(state, action.payload.id);
			if (!b) return;
			b.status = "delivered";
			b.items.forEach((i) => { if (i.status !== "removed") i.deliveredAt = action.payload.date; });
			if (b.deposit && action.payload.deposit !== null) b.deposit.collected = action.payload.deposit;
			log(b, "Delivered to customer", action.payload.by);
		},
		garmentReturned(state, action: PayloadAction<{ id: string; gid: string; date: string; damage: Damage | null; lateFeePerDay: number; by: string }>) {
			const { id, gid, date, damage, lateFeePerDay, by } = action.payload;
			const b = find(state, id);
			const it = b?.items.find((i) => i.gid === gid && i.status !== "removed");
			if (!b || !it || it.returnedAt) return;
			it.returnedAt = date;
			if (damage) {
				b.damages.push(damage);
				log(b, "Returned with damage or missing items", by);
			} else log(b, "Returned item", by);
			if (b.items.every((i) => i.status === "removed" || i.returnedAt)) {
				const days = Math.max(0, Math.round((Date.parse(date) - Date.parse(b.ret)) / 864e5));
				const fee = days * lateFeePerDay;
				const dmg = b.damages.reduce((s, x) => s + x.repair + x.replace, 0);
				b.status = "returned";
				b.actual = date;
				// Charges are recovered from the security deposit first (the late fee, then the damage); only what the deposit
				// cannot cover is added to the invoice, so nothing is charged twice. With no deposit, all of it goes on the invoice.
				const held = b.deposit ? b.deposit.collected : 0;
				const lateCovered = Math.min(held, fee);
				const damageCovered = Math.min(held - lateCovered, dmg);
				if (b.deposit) {
					b.deposit.late = lateCovered;
					b.deposit.damage = damageCovered;
					b.deposit.status = "collected";
				}
				if (b.invoice) {
					b.invoice.lateFee = fee - lateCovered;
					b.invoice.damage = dmg - damageCovered;
				}
				log(b, "All garments returned", by);
			}
		},
		depositSettled(state, action: PayloadAction<{ id: string; by: string }>) {
			const b = find(state, action.payload.id);
			if (!b?.deposit) return;
			b.deposit.status = "settled";
			log(b, "Deposit settled", action.payload.by);
		},
		alterationStatusSet(state, action: PayloadAction<{ id: string; gid: string; to: AlterationStatus; by: string }>) {
			const b = find(state, action.payload.id);
			const it = b?.items.find((i) => i.gid === action.payload.gid);
			if (!b || !it?.alt) return;
			it.alt.status = action.payload.to;
			log(b, `Alteration ${action.payload.to === "completed" ? "completed" : "started"}: ${it.alt.loc}`, it.alt.tailor);
		}
	}
});

export const { staffRenamed, setFilters, bookingCreated, bookingEdited, bookingItemsChanged, bookingCancelled, markedReady, paymentAdded, discountApplied, handoverSaved, delivered, garmentReturned, depositSettled, alterationStatusSet } = bookingSlice.actions;
export default bookingSlice.reducer;
