import type { Product, Sale } from "../types/sale.types";

export const demoProducts: Product[] = [
	{ id: "p1", sku: "PRD-001", name: "Formal shoes (brown)", cat: "Footwear", price: 3400, stock: 12 },
	{ id: "p2", sku: "PRD-002", name: "Silk tie", cat: "Accessories", price: 650, stock: 30 },
	{ id: "p3", sku: "PRD-003", name: "Cufflinks", cat: "Accessories", price: 850, stock: 0 },
	{ id: "p4", sku: "PRD-004", name: "Pocket square set", cat: "Accessories", price: 1200, stock: 18 },
	{ id: "p5", sku: "PRD-005", name: "Leather belt", cat: "Accessories", price: 1100, stock: 9 }
];

export const demoSales: Sale[] = [
	{ id: "SL-512", branch: "b1", date: "2026-11-22", cust: "Walk-in Arjun", staff: "Priya Nair", items: [["Pocket square set", 1, 1200]], mode: "UPI", status: "completed", notes: "" },
	{ id: "SL-511", branch: "b1", date: "2026-11-21", cust: "Diya Nair", staff: "Rahul Verma", items: [["Formal shoes (brown)", 1, 3400]], mode: "Card", status: "completed", notes: "" },
	{ id: "SL-510", branch: "b1", date: "2026-11-19", cust: "-", staff: "Priya Nair", items: [["Cufflinks", 1, 850]], mode: "Cash", status: "cancelled", notes: "Customer changed mind" },
	{ id: "SL-509", branch: "b2", date: "2026-11-18", cust: "Walk-in Nikhil", staff: "Divya Rao", items: [["Silk tie", 2, 650]], mode: "Cash", status: "completed", notes: "" }
];
