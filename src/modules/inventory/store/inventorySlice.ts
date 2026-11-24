import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { demoCategories, demoGarments } from "../demo/demo-garments";
import type { Garment, GarmentFilters, GarmentStatus } from "../types/inventory.types";

interface InventoryState {
	garments: Garment[];
	categories: string[];
	filters: GarmentFilters;
}

const initialState: InventoryState = { garments: demoGarments, categories: demoCategories, filters: { size: "", color: "", cat: "" } };

const inventorySlice = createSlice({
	name: "inventory",
	initialState,
	reducers: {
		setGarmentStatus(state, action: PayloadAction<{ id: string; status: GarmentStatus }>) {
			const g = state.garments.find((x) => x.id === action.payload.id);
			if (g) g.status = action.payload.status;
		},
		countRental(state, action: PayloadAction<string>) {
			const g = state.garments.find((x) => x.id === action.payload);
			if (g) g.rents += 1;
		},
		addGarments(state, action: PayloadAction<Garment[]>) {
			state.garments.push(...action.payload);
		},
		addCategory(state, action: PayloadAction<string>) {
			state.categories.push(action.payload);
		},
		setFilters(state, action: PayloadAction<GarmentFilters>) {
			state.filters = action.payload;
		}
	}
});

export const { setGarmentStatus, countRental, addGarments, addCategory, setFilters } = inventorySlice.actions;
export default inventorySlice.reducer;
