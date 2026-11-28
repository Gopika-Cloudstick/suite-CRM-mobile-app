import type { Product, ProductEvent, Sale, SaleCategory } from "../types/sale.types";

export const demoSaleCategories: SaleCategory[] = ["Footwear", "Accessories", "Shirts"].map((name) => ({ name, active: true }));

type Seed = Omit<Product, "active" | "created">;

const seed: Seed[] = [
	{ id: "p1", sku: "PRD-001", name: "Formal shoes (brown)", cat: "Footwear", brand: "Clarks", size: "9", color: "Brown", cost: 2200, price: 3400, stock: 12, branch: "b1" },
	{ id: "p2", sku: "PRD-002", name: "Silk tie", cat: "Accessories", brand: "Raymond", size: "", color: "Maroon", cost: 300, price: 650, stock: 30, branch: "b1" },
	{ id: "p3", sku: "PRD-003", name: "Cufflinks", cat: "Accessories", brand: "Peora", size: "", color: "Silver", cost: 400, price: 850, stock: 0, branch: "b1" },
	{ id: "p4", sku: "PRD-004", name: "Pocket square set", cat: "Accessories", brand: "Louis Philippe", size: "", color: "Assorted", cost: 600, price: 1200, stock: 18, branch: "b1" },
	{ id: "p5", sku: "PRD-005", name: "Leather belt", cat: "Accessories", brand: "Woodland", size: "34", color: "Black", cost: 500, price: 1100, stock: 9, branch: "b1" },
	{ id: "p6", sku: "PRD-006", name: "Silk tie", cat: "Accessories", brand: "Raymond", size: "", color: "Navy", cost: 300, price: 650, stock: 14, branch: "b2" },
	{ id: "p7", sku: "PRD-007", name: "White formal shirt", cat: "Shirts", brand: "Van Heusen", size: "40", color: "White", cost: 900, price: 1800, stock: 10, branch: "b3" }
];

export const demoProducts: Product[] = seed.map((p) => ({ ...p, active: true, created: "2026-01-15" }));

export const demoProductEvents: ProductEvent[] = seed.map((p, i) => ({ id: "pe" + (i + 1), pid: p.id, at: "2026-01-15 10:00", action: "created", desc: `Added with ${p.stock} in stock`, by: "System" }));

export const demoSales: Sale[] = [
	{ id: "SL-512", branch: "b1", date: "2026-11-22", cust: "Walk-in Arjun", staff: "Priya Nair", items: [["Pocket square set", 1, 1200, "p4"]], mode: "UPI", status: "completed", notes: "" },
	{ id: "SL-511", branch: "b1", date: "2026-11-21", cust: "Diya Nair", staff: "Rahul Verma", items: [["Formal shoes (brown)", 1, 3400, "p1"]], mode: "Card", status: "completed", notes: "" },
	{ id: "SL-510", branch: "b1", date: "2026-11-19", cust: "-", staff: "Priya Nair", items: [["Cufflinks", 1, 850, "p3"]], mode: "Cash", status: "cancelled", notes: "Customer changed mind" },
	{ id: "SL-509", branch: "b2", date: "2026-11-18", cust: "Walk-in Nikhil", staff: "Divya Rao", items: [["Silk tie", 2, 650, "p6"]], mode: "Cash", status: "completed", notes: "" }
];
