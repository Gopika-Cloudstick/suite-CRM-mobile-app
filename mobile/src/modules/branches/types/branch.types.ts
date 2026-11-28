export interface Branch {
	id: string;
	name: string;
	code: string;
	city: string;
	phone: string;
	email: string;
	gst: string;
	deposit: boolean;
	depositPct: number;
	address: string;
	prefix: string;
	/** Whether the branch is open. A branch with nothing set is active. */
	active?: boolean;
	/** A practice branch: its figures are left out of reports and totals. */
	test?: boolean;
	/** How many digits the number of a new barcode has (4 when not set). */
	barcodeDigits?: number;
}

export const isActive = (b: Branch) => b.active !== false;
export const BARCODE_DIGITS = [4, 5, 6, 7, 8, 9];

export interface FinancialYear {
	id: string;
	label: string;
	start: string;
	end: string;
	locked: boolean;
	/** Every time it was created, changed, locked or unlocked: what, why, by whom and when. */
	log?: { action: "created" | "updated" | "locked" | "unlocked"; reason: string; by: string; at: string }[];
}
