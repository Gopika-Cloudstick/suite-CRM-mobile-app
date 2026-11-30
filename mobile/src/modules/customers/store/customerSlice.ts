import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { demoCustomers } from "../demo/demo-customers";
import type { Customer } from "../types/customer.types";

interface CustomerState {
	customers: Customer[];
}

const initialState: CustomerState = { customers: demoCustomers };

const customerSlice = createSlice({
	name: "customers",
	initialState,
	reducers: {
		// The customers as the server has them.
		customersLoaded(state, action: PayloadAction<Customer[]>) {
			state.customers = action.payload;
		},
		addCustomer(state, action: PayloadAction<Customer>) {
			state.customers.push(action.payload);
		},
		updateCustomer(state, action: PayloadAction<Customer>) {
			const i = state.customers.findIndex((c) => c.id === action.payload.id);
			if (i >= 0) state.customers[i] = action.payload;
		},
		removeCustomer(state, action: PayloadAction<string>) {
			state.customers = state.customers.filter((c) => c.id !== action.payload);
		},
		addNote(state, action: PayloadAction<{ id: string; text: string; date: string; by?: string }>) {
			state.customers.find((c) => c.id === action.payload.id)?.notes.push([action.payload.text, action.payload.date, action.payload.by]);
		},
		removeNote(state, action: PayloadAction<{ id: string; index: number }>) {
			state.customers.find((c) => c.id === action.payload.id)?.notes.splice(action.payload.index, 1);
		}
	}
});

export const { addCustomer, updateCustomer, removeCustomer, addNote, removeNote , customersLoaded } = customerSlice.actions;
export default customerSlice.reducer;
