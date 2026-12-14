/** What the person does, as on the website: it decides who is offered for sales, alterations and bulk bookings. */
export type StaffType = "sales" | "tailor" | "manager" | "accountant";

export interface Staff {
	id: string;
	name: string;
	/** The permission role: what the person can see and do. */
	role: string;
	/** What the person does. Older saved accounts have none; see staffTypeOf. */
	type?: StaffType;
	/** Eligible for the automatic assignment of bulk bookings. Everyone is, unless this is false. */
	autoAssign?: boolean;
	branch: string;
	active: boolean;
	phone: string;
	email: string;
	code: string;
	joined: string;
	maxDiscount: number;
	/** Demo build only: there is no server, so credentials live in app state. */
	password: string;
}

export type StaffInput = Pick<Staff, "name" | "email" | "phone" | "role" | "branch" | "joined" | "maxDiscount" | "type" | "autoAssign">;

export interface Role {
	id: string;
	name: string;
	description?: string;
	active: boolean;
	/** A system role: its permissions are fixed, and it cannot be edited, deactivated or deleted. */
	system?: boolean;
}

/** The permissions beyond viewing and changing a module. */
export const SPECIAL_KEYS = ["delete_invoice", "backdate_invoice", "skip_advance", "custom_invoice_number", "backdate_return", "approve_discount", "authorize_booking_removal", "approve_repair", "override_early_delivery"] as const;
export type SpecialKey = (typeof SPECIAL_KEYS)[number];
export type SpecialMap = Record<string, Record<SpecialKey, boolean>>;

export type PermissionMap = Record<string, Record<string, { view: boolean; change: boolean }>>;
