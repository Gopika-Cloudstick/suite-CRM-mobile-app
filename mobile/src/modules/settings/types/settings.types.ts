/** One step of the late-fee slabs: the fee for a booking that is from `from` to `to` days late (`to` 0 = no end). */
export interface LateSlab {
	from: number;
	to: number;
	amount: number;
}

export type BulkRule = "least_open" | "round_robin";
export type BulkStaffType = "sales" | "manager" | "tailor" | "accountant";

export interface AppSettings {
	company: string;
	tax: number;
	advance: number;
	enforceAdvance: boolean;
	deposit: boolean;
	depositPct: number;
	/** The daily late fee. */
	lateFee: number;
	lateGraceDays: number;
	/** The most a late fee can come to; 0 = no limit. */
	lateCap: number;
	lateSlabs: LateSlab[];
	/** The most that can be taken off one invoice, all discounts together, as a % of its subtotal; 100 = no extra limit. */
	maxDiscountPct: number;
	bufferDays: number;
	/** A booking with this many garments or more is a bulk booking and is handed to a staff member automatically; 0 = off. */
	bulkThreshold: number;
	bulkRule: BulkRule;
	bulkStaffType: BulkStaffType;
	pickupReminderDays: number;
	returnReminderDays: number;
	requireId: boolean;
	discountLimit: number;
	lateFeeType: "daily" | "slab";
	countryCode: string;
	terms: string;
	/** Banks offered when a payment is taken by card, UPI or transfer. Added and removed from the bank picker. */
	banks: string[];
}

export type ThemePref = "system" | "light" | "dark";

export interface SettingsState extends AppSettings {
	theme: ThemePref;
	branchId: string;
	user: string;
	userId: string;
	signedIn: boolean;
}
