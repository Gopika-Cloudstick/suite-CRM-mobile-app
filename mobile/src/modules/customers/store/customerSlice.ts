import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { Customer } from "../types/customer.types";

interface CustomerState {
	customers: Customer[];
}

const initialState: CustomerState = { customers: [] };

const customerSlice = createSlice({
	name: "customers",
	initialState,
	reducers: {
		// The customers as the server has them.
		customersLoaded(state, action: PayloadAction<Customer[]>) {
			// The list does not carry the notes: a customer already loaded keeps the notes read from its own record.
			// Notes read from the record are the fuller copy, so they win over whatever the list carries.
			const had = new Map(state.customers.map((c) => [c.id, c.notes]));
			state.customers = action.payload.map((c) => {
				const kept = had.get(c.id) ?? [];
				return { ...c, notes: kept.length >= c.notes.length ? kept : c.notes };
			});
		},
		customerNotesLoaded(state, action: PayloadAction<{ id: string; notes: Customer["notes"] }>) {
			const c = state.customers.find((x) => x.id === action.payload.id);
			if (c) c.notes = action.payload.notes;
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

export const { addCustomer, updateCustomer, removeCustomer, addNote, removeNote, customersLoaded, customerNotesLoaded } = customerSlice.actions;
export default customerSlice.reducer;
