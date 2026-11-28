/**
 * scheduled: dated in the future, nothing has moved yet; it moves on that day.
 * active: a temporary transfer that is out and has not come back. completed: a permanent transfer (the home branch changed).
 * returned: a temporary transfer that came back. cancelled: made by mistake, kept in the list.
 */
export type TransferStatus = "scheduled" | "active" | "completed" | "returned" | "cancelled";

export interface Transfer {
	id: string;
	kind: "garment" | "product";
	name: string;
	/** The garment's barcode or the product's SKU. */
	code: string;
	/** The garment moved, when it is one. */
	garment?: string;
	from: string;
	to: string;
	type: "temporary" | "permanent";
	/** The day it moves (or moved). */
	date: string;
	expected: string;
	returned: string;
	note: string;
	by: string;
	status: TransferStatus;
	/** Products: how many units are sent, and how many have come back. A garment is always 1. */
	qty: number;
	returnedQty: number;
}

/** Units of a product transfer that are still out. */
export const outstanding = (t: Transfer) => Math.max(0, t.qty - t.returnedQty);
