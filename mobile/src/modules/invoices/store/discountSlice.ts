import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { DiscountRequest } from "../types/discount.types";

interface DiscountState {
	requests: DiscountRequest[];
}

const initialState: DiscountState = { requests: [] };

const discountSlice = createSlice({
	name: "discounts",
	initialState,
	reducers: {
		discountsLoaded(state, action: PayloadAction<DiscountRequest[]>) {
			state.requests = action.payload;
		},
		addRequest(state, action: PayloadAction<DiscountRequest>) {
			state.requests.unshift(action.payload);
		},
		// Only a pending request can be decided, and only once.
		decide(state, action: PayloadAction<{ id: string; status: "approved" | "rejected"; by: string; on: string; note?: string }>) {
			const d = state.requests.find((x) => x.id === action.payload.id);
			if (!d || d.status !== "pending") return;
			d.status = action.payload.status;
			d.decidedBy = action.payload.by;
			d.decidedOn = action.payload.on;
			d.note = action.payload.note;
		}
	}
});

export const { addRequest, decide, discountsLoaded } = discountSlice.actions;
export default discountSlice.reducer;
