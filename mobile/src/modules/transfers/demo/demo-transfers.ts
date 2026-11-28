import type { Transfer } from "../types/transfer.types";

export const demoTransfers: Transfer[] = [
	{ id: "t1", kind: "garment", name: "Teal Bandhgala", code: "UCI-0031", from: "Indiranagar", to: "Koramangala", type: "temporary", date: "2026-11-20", expected: "2026-11-26", returned: "", note: "For Koramangala wedding booking", by: "Karan Patel", status: "active", qty: 1, returnedQty: 0 },
	{ id: "t2", kind: "garment", name: "Emerald Gown", code: "UCJ-0008", from: "Jayanagar", to: "Indiranagar", type: "permanent", date: "2026-11-02", expected: "", returned: "", note: "Stock rebalancing", by: "Karan Patel", status: "completed", qty: 1, returnedQty: 0 },
	{ id: "t3", kind: "product", name: "Pocket square set", code: "PRD-004", from: "Indiranagar", to: "Jayanagar", type: "permanent", date: "2026-10-28", expected: "", returned: "", note: "", by: "Karan Patel", status: "completed", qty: 20, returnedQty: 0 }
];
