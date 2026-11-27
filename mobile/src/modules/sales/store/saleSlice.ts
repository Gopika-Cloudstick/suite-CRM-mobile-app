import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { demoProducts, demoSales } from "../demo/demo-sales";
import type { Product, Sale } from "../types/sale.types";

interface SaleState {
	products: Product[];
	sales: Sale[];
}

const initialState: SaleState = { products: demoProducts, sales: demoSales };

const saleSlice = createSlice({
	name: "sales",
	initialState,
	reducers: {
		staffRenamed(state, action: PayloadAction<{ from: string; to: string }>) {
			state.sales.forEach((x) => { if (x.staff === action.payload.from) x.staff = action.payload.to; });
		},
		saleCompleted(state, action: PayloadAction<Sale & { lines: { id: string; qty: number }[] }>) {
			const { lines, ...sale } = action.payload;
			lines.forEach((l) => {
				const p = state.products.find((x) => x.id === l.id);
				if (p) p.stock -= l.qty;
			});
			state.sales.unshift(sale);
		},
		// Cancelling a sale puts its stock back on the shelf and keeps the reason apart from the sale's own notes.
		saleCancelled(state, action: PayloadAction<{ id: string; reason: string }>) {
			const s = state.sales.find((x) => x.id === action.payload.id);
			if (!s || s.status === "cancelled") return;
			s.status = "cancelled";
			s.cancelReason = action.payload.reason;
			s.items.forEach(([name, qty]) => {
				const p = state.products.find((x) => x.name === name);
				if (p) p.stock += qty;
			});
		},
		addProduct(state, action: PayloadAction<Product>) {
			state.products.push(action.payload);
		},
		adjustStock(state, action: PayloadAction<{ id: string; delta: number }>) {
			const p = state.products.find((x) => x.id === action.payload.id);
			if (p) p.stock = Math.max(0, p.stock + action.payload.delta);
		}
	}
});

export const { staffRenamed, saleCompleted, saleCancelled, addProduct, adjustStock } = saleSlice.actions;
export default saleSlice.reducer;
