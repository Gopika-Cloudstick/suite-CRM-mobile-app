export interface Staff {
	id: string;
	name: string;
	role: string;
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

export type StaffInput = Pick<Staff, "name" | "email" | "phone" | "role" | "branch" | "joined" | "maxDiscount">;

export interface Role {
	id: string;
	name: string;
	active: boolean;
}

export type PermissionMap = Record<string, Record<string, { view: boolean; change: boolean }>>;
