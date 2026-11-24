export interface Staff {
	id: string;
	name: string;
	role: string;
	branch: string;
	active: boolean;
	phone: string;
}

export interface Role {
	id: string;
	name: string;
	active: boolean;
}

export type PermissionMap = Record<string, Record<string, { view: boolean; change: boolean }>>;
