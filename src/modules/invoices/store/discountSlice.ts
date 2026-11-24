import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { demoDiscounts } from "../demo/demo-discounts";
import type { DiscountRequest } from "../types/discount.types";

interface DiscountState {
	requests: DiscountRequest[];
}

const initialState: DiscountState = { requests: demoDiscounts };

const discountSlice = createSlice({
	name: "discounts",
	initialState,
	reducers: {
		addRequest(state, action: PayloadAction<DiscountRequest>) {
			state.requests.unshift(action.payload);
		},
		decide(state, action: PayloadAction<{ id: string; status: "approved" | "rejected" }>) {
			const d = state.requests.find((x) => x.id === action.payload.id);
			if (d) d.status = action.payload.status;
		}
	}
});

export const { addRequest, decide } = discountSlice.actions;
export default discountSlice.reducer;
