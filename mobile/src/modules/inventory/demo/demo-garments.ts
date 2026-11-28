import type { AccessoryItem, Category, Garment, Movement } from "../types/inventory.types";

export const demoCategories: Category[] = ["Suit", "Sherwani", "Blazer", "Tuxedo", "Lehenga", "Gown", "Bandhgala", "Kurta"].map((name) => ({ name, active: true }));

// The accessories the shop offers; a garment picks the ones that go with it.
export const demoAccessories: AccessoryItem[] = [
	{ id: "ac1", name: "Tie", price: 200, active: true },
	{ id: "ac2", name: "Pocket square", price: 150, active: true },
	{ id: "ac3", name: "Stole", price: 400, active: true },
	{ id: "ac4", name: "Mojari", price: 300, active: true },
	{ id: "ac5", name: "Bow tie", price: 150, active: true },
	{ id: "ac6", name: "Cufflinks", price: 250, active: true },
	{ id: "ac7", name: "Dupatta", price: 500, active: true },
	{ id: "ac8", name: "Belt", price: 200, active: true }
];

type Seed = Omit<Garment, "desc" | "active">;

const seed: Seed[] = [
	{ id: "g1", bc: "UCI-0014", name: "Navy Wool Suit", cat: "Suit", brand: "Raymond", size: "40R", color: "Navy", branch: "b1", status: "ready_to_deliver", rents: 18, rent: 3500, cost: 18000, grade: "A", bought: "2025-02-10", hex: "#1c2541", acc: [{ id: "a1", name: "Tie", price: 200 }, { id: "a2", name: "Pocket square", price: 150 }] },
	{ id: "g2", bc: "UCI-0022", name: "Ivory Sherwani", cat: "Sherwani", brand: "Manyavar", size: "42", color: "Ivory", branch: "b1", status: "delivered", rents: 11, rent: 6000, cost: 32000, grade: "A", bought: "2025-05-02", hex: "#b09a6e", acc: [{ id: "a3", name: "Stole", price: 400 }, { id: "a4", name: "Mojari", price: 300 }] },
	{ id: "g3", bc: "UCI-0007", name: "Charcoal Blazer", cat: "Blazer", brand: "Louis Philippe", size: "38R", color: "Charcoal", branch: "b1", status: "ready_to_deliver", rents: 25, rent: 1800, cost: 9000, grade: "B", bought: "2024-11-20", hex: "#3b4252", acc: [{ id: "a5", name: "Bow tie", price: 150 }] },
	{ id: "g4", bc: "UCI-0003", name: "Black Tuxedo", cat: "Tuxedo", brand: "Raymond", size: "40L", color: "Black", branch: "b1", status: "delivered", rents: 31, rent: 4200, cost: 22000, grade: "B", bought: "2024-08-15", hex: "#11131a", acc: [{ id: "a6", name: "Bow tie", price: 150 }, { id: "a7", name: "Cufflinks", price: 250 }] },
	{ id: "g5", bc: "UCI-0009", name: "Maroon Lehenga", cat: "Lehenga", brand: "Sabyasachi Inspired", size: "M", color: "Maroon", branch: "b1", status: "booked", rents: 9, rent: 7500, cost: 42000, grade: "A", bought: "2025-09-01", hex: "#7a1f3d", acc: [{ id: "a8", name: "Dupatta", price: 500 }] },
	{ id: "g6", bc: "UCI-0031", name: "Teal Bandhgala", cat: "Bandhgala", brand: "Manyavar", size: "40", color: "Teal", branch: "b1", status: "delivered", rents: 14, rent: 2800, cost: 14000, grade: "A", bought: "2025-03-12", hex: "#0f6b6d", acc: [] },
	{ id: "g7", bc: "UCI-0012", name: "Emerald Gown", cat: "Gown", brand: "Zara", size: "S", color: "Emerald", branch: "b1", status: "available", rents: 7, rent: 5200, cost: 26000, grade: "A", bought: "2025-07-22", hex: "#13694d", acc: [{ id: "a9", name: "Belt", price: 200 }] },
	{ id: "g8", bc: "UCI-0040", name: "Beige Kurta Set", cat: "Kurta", brand: "Fabindia", size: "L", color: "Beige", branch: "b1", status: "damaged", rents: 20, rent: 1500, cost: 6000, grade: "C", bought: "2024-06-05", hex: "#a8946a", acc: [] },
	{ id: "g9", bc: "UCI-0051", name: "Royal Blue Tuxedo", cat: "Tuxedo", brand: "Raymond", size: "42R", color: "Royal blue", branch: "b1", status: "available", rents: 4, rent: 4500, cost: 24000, grade: "A", bought: "2026-01-18", hex: "#26418f", acc: [{ id: "a10", name: "Bow tie", price: 150 }] },
	{ id: "g10", bc: "UCI-0052", name: "Grey Three-piece Suit", cat: "Suit", brand: "Van Heusen", size: "40R", color: "Grey", branch: "b1", status: "booked", rents: 6, rent: 3800, cost: 19000, grade: "A", bought: "2026-02-02", hex: "#6b7280", acc: [{ id: "a11", name: "Tie", price: 200 }] },
	{ id: "g11", bc: "UCI-0044", name: "Pink Anarkali", cat: "Gown", brand: "Libas", size: "M", color: "Pink", branch: "b1", status: "inspection", rents: 12, rent: 3200, cost: 12000, grade: "B", bought: "2025-01-30", hex: "#c0508a", acc: [] },
	{ id: "g12", bc: "UCI-0002", name: "Old Brown Blazer", cat: "Blazer", brand: "Park Avenue", size: "40R", color: "Brown", branch: "b1", status: "retired", rents: 52, rent: 1200, cost: 7000, grade: "C", bought: "2023-04-11", hex: "#6b4f3a", acc: [] },
	{ id: "g13", bc: "UCK-0001", name: "Cream Sherwani", cat: "Sherwani", brand: "Manyavar", size: "40", color: "Cream", branch: "b2", status: "booked", rents: 3, rent: 5500, cost: 28000, grade: "A", bought: "2026-03-10", hex: "#d9c9a3", acc: [] },
	{ id: "g14", bc: "UCK-0002", name: "Navy Blue Blazer", cat: "Blazer", brand: "Raymond", size: "42R", color: "Navy", branch: "b2", status: "available", rents: 5, rent: 2200, cost: 11000, grade: "A", bought: "2026-04-18", hex: "#1f2d52", acc: [] },
	{ id: "g15", bc: "UCJ-0001", name: "Red Lehenga", cat: "Lehenga", brand: "Libas", size: "M", color: "Red", branch: "b3", status: "available", rents: 2, rent: 6500, cost: 34000, grade: "A", bought: "2026-05-05", hex: "#a8232a", acc: [] }
];

export const demoGarments: Garment[] = seed.map((g) => ({ ...g, desc: "", active: true }));

// Every garment came in on the day it was bought; a few later events are known too.
export const demoMovements: Movement[] = [
	...seed.map((g, i): Movement => ({ id: "m" + (i + 1), gid: g.id, at: g.bought + " 10:00", type: "stock_in", to: "available", branch: g.branch, by: "System", note: "Purchase" })),
	{ id: "m16", gid: "g8", at: "2026-10-30 17:20", type: "damaged", from: "delivered", to: "damaged", branch: "b1", by: "System", note: "BK-1039" },
	{ id: "m17", gid: "g7", at: "2026-11-15 12:05", type: "status_change", from: "delivered", to: "returned", branch: "b1", by: "System", note: "Returned · BK-1044" },
	{ id: "m18", gid: "g6", at: "2026-11-20 11:30", type: "transfer_out", branch: "b1", by: "Karan Patel", note: "Indiranagar → Koramangala" }
];
