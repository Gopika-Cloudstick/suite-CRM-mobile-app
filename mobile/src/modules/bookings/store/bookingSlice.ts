import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { nowStamp } from "@/common/utils/format";
import { demoBookings } from "../demo/demo-bookings";
import type { AlterationStatus, Booking, BookingFilters, Damage, Handover, Payment } from "../types/booking.types";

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
		bookingEdited(state, action: PayloadAction<{ id: string; pickup: string; ptime: string; ret: string; staff: string; notes: string; by: string }>) {
			const { id, by, ...rest } = action.payload;
			const b = find(state, id);
			if (!b) return;
			Object.assign(b, rest);
			log(b, "Booking updated", by);
		},
		bookingCancelled(state, action: PayloadAction<{ id: string; reason: string; by: string }>) {
			const b = find(state, action.payload.id);
			if (!b) return;
			b.status = "cancelled";
			if (b.invoice) b.invoice.status = "cancelled";
			log(b, "Booking cancelled: " + action.payload.reason, action.payload.by);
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
		discountApplied(state, action: PayloadAction<{ id: string; amount: number; taxPct: number }>) {
			const inv = find(state, action.payload.id)?.invoice;
			if (!inv) return;
			inv.discount += action.payload.amount;
			inv.tax = Math.round((inv.sub - inv.discount) * action.payload.taxPct) / 100;
			inv.total = inv.sub - inv.discount + inv.tax;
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
			b.items.forEach((i) => { i.deliveredAt = action.payload.date; });
			if (b.deposit && action.payload.deposit !== null) b.deposit.collected = action.payload.deposit;
			log(b, "Delivered to customer", action.payload.by);
		},
		garmentReturned(state, action: PayloadAction<{ id: string; gid: string; date: string; damage: Damage | null; lateFeePerDay: number; by: string }>) {
			const { id, gid, date, damage, lateFeePerDay, by } = action.payload;
			const b = find(state, id);
			const it = b?.items.find((i) => i.gid === gid);
			if (!b || !it) return;
			it.returnedAt = date;
			if (damage) {
				b.damages.push(damage);
				log(b, "Returned with damage or missing items", by);
			} else log(b, "Returned item", by);
			if (b.items.every((i) => i.returnedAt)) {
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

export const { staffRenamed, setFilters, bookingCreated, bookingEdited, bookingCancelled, markedReady, paymentAdded, discountApplied, handoverSaved, delivered, garmentReturned, depositSettled, alterationStatusSet } = bookingSlice.actions;
export default bookingSlice.reducer;
