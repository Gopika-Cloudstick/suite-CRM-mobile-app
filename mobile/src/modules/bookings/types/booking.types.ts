export type BookingStatus = "booked" | "ready_to_deliver" | "delivered" | "returned" | "cancelled";
export type AlterationStatus = "pending" | "in_progress" | "completed";

export interface Alteration {
	loc: string;
	req: string;
	desc: string;
	tailor: string;
	due: string;
	status: AlterationStatus;
}

export interface BookingItem {
	gid: string;
	acc: string[];
	alt: Alteration | null;
	deliveredAt: string | null;
	returnedAt: string | null;
	status: "active" | "removed";
	/** The rent agreed for this garment when it differs from its listed rent (a raised price, or an exchange for a dearer garment). */
	price?: number;
}

export interface Payment {
	amt: number;
	mode: string;
	date: string;
	ref: string;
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
	/** Late fee and damage charges added to the invoice. When a security deposit covers them they are not added here; only what the deposit could not cover is. */
	lateFee?: number;
	damage?: number;
}

export interface Deposit {
	required: number;
	collected: number;
	late: number;
	damage: number;
	status: "collected" | "settled" | "refunded";
}

export interface Handover {
	kind: "pickup" | "return";
	name: string;
	phone: string;
	self: boolean;
	idOk: boolean;
	notes: string;
	staff: string;
}

export interface Damage {
	gid: string;
	desc: string;
	missing: string;
	repair: number;
	replace: number;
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
	handledBy: string;
	notes: string;
	handovers: Handover[];
	damages: Damage[];
	history: HistoryEntry[];
	deposit: Deposit | null;
	invoice: Invoice | null;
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
	sort: "day" | "newest" | "pickup_asc" | "pickup_desc" | "customer";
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
	deposit: string;
	pays: DraftPayment[];
	notes: string;
	enquiry: string;
}
