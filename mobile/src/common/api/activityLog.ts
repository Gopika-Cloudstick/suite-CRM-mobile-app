import type { ActivityFilters, ActivityOptions, ActivityRow } from "@/modules/activityLog/types/activity.types";
import type { Paged } from "@/modules/customerLocations/types/location.types";
import { api } from "./client";

// The website's Activity log: who changed what, and when (after /users/:id). The server rejects it without "can view setting".
const PATH = "/activity-log";

const mapRow = (r: any): ActivityRow => ({
	id: Number(r.id),
	staffId: r.staff_id ?? null,
	staffName: String(r.staff_name ?? ""),
	action: String(r.action ?? ""),
	entity: String(r.entity ?? ""),
	entityId: r.entity_id ?? null,
	description: String(r.description ?? ""),
	createdAt: String(r.created_at ?? "")
});

// Empty filters are not sent.
export async function fetchActivity(f: ActivityFilters, page: number, limit: number): Promise<Paged<ActivityRow>> {
	const query = Object.fromEntries(Object.entries({ ...f, search: f.search.trim(), page, limit }).filter(([, v]) => v !== ""));
	const m = (await api.get(PATH, query)).message ?? {};
	const data: ActivityRow[] = (Array.isArray(m.data) ? m.data : []).map(mapRow);
	const pages = Number(m.total_pages);
	return { data, total: Number(m.total ?? data.length), totalPages: Number.isFinite(pages) && pages > 0 ? pages : undefined };
}

// Every section and action found in the log, for the filter lists.
export async function fetchActivityOptions(): Promise<ActivityOptions> {
	const d = (await api.get(PATH + "/filters")).data ?? {};
	return { entities: Array.isArray(d.entities) ? d.entities.map(String) : [], actions: Array.isArray(d.actions) ? d.actions.map(String) : [] };
}
