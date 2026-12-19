export type GarmentStatus = "available" | "booked" | "ready_to_deliver" | "delivered" | "returned" | "inspection" | "alteration" | "damaged" | "retired";

export type Grade = "A" | "B" | "C";

export interface Accessory {
	id: string;
	name: string;
	price: number;
}

/** An accessory of the shop's catalogue (Setup), which garments pick from. */
export interface AccessoryItem {
	id: string;
	name: string;
	price: number;
	/** Total pieces of this accessory in inventory. */
	quantity?: number;
	/** Pieces not out on a booking right now (the most that can be taken). Missing when the server does not say. */
	available?: number;
	active: boolean;
	/** The accessory's photo (a link from the server, or a file on this phone until it has been uploaded). */
	image?: string;
	/** Every branch keeps its own accessories (name, price, photo and stock): the branch this one belongs to. */
	branch?: string;
}

export interface Category {
	name: string;
	active: boolean;
	/** A photo of the category (a local file address). */
	image?: string;
}

export interface Garment {
	id: string;
	bc: string;
	name: string;
	cat: string;
	brand: string;
	size: string;
	color: string;
	/** The branch the garment is at now. */
	branch: string;
	status: GarmentStatus;
	rents: number;
	rent: number;
	cost: number;
	grade: Grade;
	bought: string;
	hex: string;
	acc: Accessory[];
	desc: string;
	/** false once the garment has been removed from stock (its history is kept). */
	active: boolean;
	/** A photo of the garment (a local file address). */
	image?: string;
	/** What to show for the garment: its own photo, else the category picture the website uses (sherwani, suit, coat, gown). */
	shown?: string;
	/** The branch the garment belongs to while it is on loan at another branch (a temporary transfer). */
	home?: string;
	/** Why the garment was retired, written when it was. */
	retireReason?: string;
}

export interface GarmentFilters {
	size: string;
	color: string;
	cat: string;
	branch: string;
}

export type MovementType = "stock_in" | "stock_out" | "retired" | "transfer_out" | "transfer_in" | "inspection_result" | "status_change" | "damaged" | "repair_started" | "repaired" | "written_off";

/** One line of a garment's life in stock: bought, moved, inspected, damaged, repaired, retired ... */
export interface Movement {
	id: string;
	gid: string;
	/** "YYYY-MM-DD HH:mm" */
	at: string;
	type: MovementType;
	from?: string;
	to?: string;
	/** The branch the garment was at when it happened. */
	branch: string;
	by: string;
	note: string;
}

export type DamageStatus = "reported" | "in_repair" | "resolved" | "written_off";

export interface DamageEvent {
	status: DamageStatus;
	at: string;
	by: string;
	note: string;
	repairCost?: number;
}

export interface DamageRecord {
	id: string;
	gid: string;
	description: string;
	missing: string;
	status: DamageStatus;
	repairCost: number;
	at: string;
	events: DamageEvent[];
}

export interface SizeRow {
	key: number;
	size: string;
	qty: string;
	/** Pieces of this size already in stock (a row that can only be raised, not lowered). */
	current?: number;
}
