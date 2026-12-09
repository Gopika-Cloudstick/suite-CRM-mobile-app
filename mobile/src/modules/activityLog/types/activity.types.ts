export interface ActivityRow {
	id: number;
	staffId: number | null;
	staffName: string;
	action: string;
	entity: string;
	entityId: number | null;
	description: string;
	createdAt: string;
}

export interface ActivityFilters {
	search: string;
	entity: string;
	action: string;
	from: string;
	to: string;
}

export interface ActivityOptions {
	entities: string[];
	actions: string[];
}
