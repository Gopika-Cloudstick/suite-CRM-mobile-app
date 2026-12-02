import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { nowStamp } from "@/common/utils/format";
import type { Product, ProductAction, ProductEvent, Sale, SaleCategory } from "../types/sale.types";

interface SaleState {
	products: Product[];
	sales: Sale[];
	categories: SaleCategory[];
	events: ProductEvent[];
}

const initialState: SaleState = { products: [], sales: [], categories: [], events: [] };

function log(state: SaleState, pid: string, action: ProductAction, desc: string, by?: string) {
	state.events.push({ id: "pe" + (state.events.length + 1), pid, at: nowStamp(), action, desc, by: by || "System" });
}

const saleSlice = createSlice({
	name: "sales",
	initialState,
	reducers: {
		// Products, sales and categories as the server has them. A product's history is read when it is opened.
		salesLoaded(state, action: PayloadAction<{ products: Product[]; sales: Sale[]; categories: SaleCategory[] }>) {
			state.products = action.payload.products;
			state.sales = action.payload.sales;
			state.categories = action.payload.categories;
		},
		productHistoryLoaded(state, action: PayloadAction<{ pid: string; events: ProductEvent[] }>) {
			state.events = [...state.events.filter((e) => e.pid !== action.payload.pid), ...action.payload.events];
		},
		staffRenamed(state, action: PayloadAction<{ from: string; to: string }>) {
			state.sales.forEach((x) => { if (x.staff === action.payload.from) x.staff = action.payload.to; });
		},
		saleCompleted(state, action: PayloadAction<Sale & { lines: { id: string; qty: number }[]; by?: string }>) {
			const { lines, by, ...sale } = action.payload;
			lines.forEach((l) => {
				const p = state.products.find((x) => x.id === l.id);
				if (!p) return;
				p.stock -= l.qty;
				log(state, p.id, "sold", `${l.qty} sold on ${sale.id}`, by);
			});
			state.sales.unshift(sale);
		},
		// Cancelling a sale puts its stock back on the shelf, pays the money back, and keeps the reason apart from the sale's own notes.
		saleCancelled(state, action: PayloadAction<{ id: string; reason: string; date: string; by?: string }>) {
			const s = state.sales.find((x) => x.id === action.payload.id);
			if (!s || s.status === "cancelled") return;
			s.status = "cancelled";
			s.cancelReason = action.payload.reason;
			s.cancelledAt = action.payload.date;
			const paid = s.payments?.length ? s.payments : [{ mode: s.mode, amt: s.total ?? s.items.reduce((t, i) => t + i[1] * i[2], 0) }];
			s.refunds = paid.map((p) => ({ ...p, at: action.payload.date }));
			s.items.forEach(([name, qty, , pid]) => {
				const p = state.products.find((x) => (pid ? x.id === pid : x.name === name && x.branch === s.branch));
				if (!p) return;
				p.stock += qty;
				log(state, p.id, "sale_cancelled", `${qty} back in stock, ${s.id} cancelled`, action.payload.by);
			});
		},
		addProducts(state, action: PayloadAction<{ list: Product[]; by?: string }>) {
			action.payload.list.forEach((p) => {
				state.products.push(p);
				log(state, p.id, "created", `Added with ${p.stock} in stock`, action.payload.by);
			});
		},
		// Changes what a product is. Its stock, SKU and branch are not changed here (stock has its own update, the branch moves with a transfer).
		updateProduct(state, action: PayloadAction<{ id: string; patch: Partial<Omit<Product, "id" | "sku" | "stock" | "branch" | "created">>; by?: string }>) {
			const p = state.products.find((x) => x.id === action.payload.id);
			if (!p) return;
			const was = p.active;
			Object.assign(p, action.payload.patch);
			log(state, p.id, "updated", "Details changed", action.payload.by);
			if (was && !p.active) log(state, p.id, "deactivated", "Switched off", action.payload.by);
			if (!was && p.active) log(state, p.id, "activated", "Switched on", action.payload.by);
		},
		setProductActive(state, action: PayloadAction<{ id: string; active: boolean }>) {
			const p = state.products.find((x) => x.id === action.payload.id);
			if (p) p.active = action.payload.active;
		},
		// Adds to (or takes from) the stock of a product, with a note of why.
		adjustStock(state, action: PayloadAction<{ id: string; delta: number; note?: string; by?: string }>) {
			const p = state.products.find((x) => x.id === action.payload.id);
			if (!p) return;
			const next = Math.max(0, p.stock + action.payload.delta);
			const applied = next - p.stock;
			p.stock = next;
			log(state, p.id, "stock_adjusted", `${applied >= 0 ? "+" : ""}${applied} (now ${next})${action.payload.note ? ": " + action.payload.note : ""}`, action.payload.by);
		},
		addSaleCategory(state, action: PayloadAction<{ name: string; image?: string }>) {
			state.categories.push({ name: action.payload.name, active: true, image: action.payload.image });
		},
		// Renaming a category renames it on its products too.
		updateSaleCategory(state, action: PayloadAction<{ name: string; to: string; image?: string }>) {
			const c = state.categories.find((x) => x.name === action.payload.name);
			if (!c) return;
			c.name = action.payload.to;
			if (action.payload.image !== undefined) c.image = action.payload.image || undefined;
			state.products.forEach((p) => { if (p.cat === action.payload.name) p.cat = action.payload.to; });
		},
		setSaleCategoryActive(state, action: PayloadAction<{ name: string; active: boolean }>) {
			const c = state.categories.find((x) => x.name === action.payload.name);
			if (c) c.active = action.payload.active;
		},
		deleteSaleCategory(state, action: PayloadAction<string>) {
			state.categories = state.categories.filter((c) => c.name !== action.payload);
		}
	}
});

export const { salesLoaded, productHistoryLoaded, staffRenamed, saleCompleted, saleCancelled, addProducts, updateProduct, setProductActive, adjustStock, addSaleCategory, updateSaleCategory, setSaleCategoryActive, deleteSaleCategory } = saleSlice.actions;
export default saleSlice.reducer;
