export type GarmentStatus = "available" | "booked" | "ready_to_deliver" | "delivered" | "returned" | "inspection" | "alteration" | "damaged" | "retired";

export interface Accessory {
	id: string;
	name: string;
	price: number;
}

export interface Garment {
	id: string;
	bc: string;
	name: string;
	cat: string;
	brand: string;
	size: string;
	color: string;
	branch: string;
	status: GarmentStatus;
	rents: number;
	rent: number;
	cost: number;
	grade: "A" | "B" | "C";
	bought: string;
	hex: string;
	acc: Accessory[];
	/** Why the garment was retired, written when it was. */
	retireReason?: string;
}

export interface GarmentFilters {
	size: string;
	color: string;
	cat: string;
}

export type StockInInput = Pick<Garment, "name" | "cat" | "size" | "color" | "brand" | "rent" | "cost"> & { qty: number };
