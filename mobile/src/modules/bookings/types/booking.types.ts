export type BookingStatus = "booked" | "ready_to_deliver" | "delivered" | "returned" | "cancelled";
export type AlterationStatus = "pending" | "in_progress" | "completed";

export interface Alteration {
	loc: string;
	req: string;
	desc: string;
	tailor: string;
	due: string;
	status: AlterationStatus;
	/** When the work was finished. */
	completedAt?: string;
	/** Each change of status: from, to, when, and who. */
	history?: [from: string, to: string, at: string, by: string][];
}

export interface BookingItem {
	gid: string;
	acc: string[];
	alt: Alteration | null;
	/** Further alterations on the same garment (the website allows several). */
	more?: Alteration[];
	deliveredAt: string | null;
	/** When the garment was scanned and verified for pickup, before the pickup handover delivers it. */
	verifiedAt?: string | null;
	returnedAt: string | null;
	status: "active" | "removed";
	/** Who handed this garment over, and who received it back. */
	deliveredBy?: string;
	returnedBy?: string;
	/** The rent agreed for this garment when it differs from its listed rent (a raised price, or an exchange for a dearer garment). */
	price?: number;
}

export interface Payment {
	amt: number;
	mode: string;
	date: string;
	ref: string;
	/** Whether it was the advance taken with the booking or a later payment. */
	type?: "advance" | "payment";
	/** Who took it, and when. */
	by?: string;
	at?: string;
}

export interface Invoice {
	no: string;
	status: "active" | "cancelled" | "closed" | "changed";
	sub: number;
	discount: number;
	tax: number;
	total: number;
	advance: number;
	date: string;
	payments: Payment[];
	/** Money paid back on the invoice (not the security deposit), e.g. an advance refunded when the booking was cancelled. */
	refunds?: Payment[];
	/** Late fee and damage charges added to the invoice. When a security deposit covers them they are not added here; only what the deposit could not cover is. */
	lateFee?: number;
	/** How many days late the garments came back, when that was charged. */
	lateDays?: number;
	damage?: number;
	/** Who raised the invoice. */
	by?: string;
	notes?: string;
	/** Why it was cancelled or closed, by whom and when. */
	statusReason?: string;
	statusBy?: string;
	statusAt?: string;
}

export interface Deposit {
	required: number;
	collected: number;
	late: number;
	damage: number;
	status: "collected" | "settled" | "refunded";
	/** How the deposit was collected at handover. */
	collectedVia?: { mode: string; bank: string; ref: string };
	/** What was given back when the deposit was settled. */
	refund?: { amount: number; mode: string; bank: string; ref: string; at: string; by: string };
}

export interface Handover {
	kind: "pickup" | "return";
	name: string;
	phone: string;
	self: boolean;
	idOk: boolean;
	notes: string;
	staff: string;
	/** When the handover was recorded. */
	at?: string;
}

export interface Damage {
	gid: string;
	desc: string;
	missing: string;
	repair: number;
	replace: number;
	/** The accessories that came back missing (an id for each one, repeated for several). */
	missingIds?: string[];
	/** Photos of the damage (up to 5). */
	photos?: string[];
}

export type HistoryEntry = [text: string, at: string, by: string];

export interface Booking {
	id: string;
	cust: string;
	branch: string;
	items: BookingItem[];
	booked: string;
	pickup: string;
	ptime: string;
	ret: string;
	actual: string | null;
	status: BookingStatus;
	bulk: boolean;
	staff: string;
	/** The server id of the sales person, when the server gave one (bookings made on the device before syncing have none). */
	staffId?: string;
	handledBy: string;
	notes: string;
	handovers: Handover[];
	damages: Damage[];
	history: HistoryEntry[];
	deposit: Deposit | null;
	invoice: Invoice | null;
	/** Set once the garments are scanned and checked for pickup. The booking only becomes Delivered when the pickup handover is confirmed. */
	verified?: { deposit: number | null; via?: { mode: string; bank: string; ref: string } };
}

export interface BookingFilters {
	pay: string;
	staff: string;
	dateBy: "booking" | "pickup" | "return" | "billing";
	from: string;
	to: string;
	bulk: boolean;
	overdue: boolean;
	pending: boolean;
	/** The branch to show; "" is all of the branches in view. */
	branch: string;
	sort: "day" | "newest" | "oldest" | "pickup_asc" | "pickup_desc" | "billing_new" | "billing_old" | "customer" | "customer_desc" | "phone_asc" | "phone_desc";
}

export interface AlterationInput {
	on: boolean;
	loc: string;
	req: string;
	desc: string;
	tailor: string;
	due: string;
}

export interface DraftItem {
	gid: string;
	acc: string[];
	alt: AlterationInput;
	/** Alterations on the accessories taken with this garment, by accessory id. */
	accAlt?: Record<string, AlterationInput>;
	/** Further alterations on the garment itself, after the first (the website allows several). */
	extra?: AlterationInput[];
}

export interface DraftPayment {
	amt: string;
	mode: string;
	bank: string;
	ref: string;
}

export interface DraftCustomer {
	id: string;
	phone: string;
	name: string;
	email: string;
	address: string;
	city: string;
	pincode: string;
	idType: string;
	idNo: string;
}

export interface BookingDraft {
	branch: string;
	staff: string;
	pickup: string;
	ptime: string;
	ret: string;
	items: DraftItem[];
	cust: DraftCustomer;
	discMode: "percent" | "amount";
	disc: string;
	discCat: string;
	discReason: string;
	/** Who the discount is given in the name of. */
	discCare: string;
	deposit: string;
	pays: DraftPayment[];
	notes: string;
	enquiry: string;
}
