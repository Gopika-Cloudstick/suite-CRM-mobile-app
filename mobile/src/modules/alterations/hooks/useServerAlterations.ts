import { useEffect, useMemo, useState } from "react";

import { api } from "@/common/api/client";
import { alterationIds } from "@/common/api/mappers";
import { useScope } from "@/common/hooks/useLookups";
import { useAlterationGroups } from "../utils/alterationGroups";

export interface AlterationQuery { search?: string; assigned_staff_id?: string; branch_id?: string; from_date?: string; to_date?: string }

export interface ServerAlterations {
	/** Alteration id -> status for every row the website's list holds under these filters (decides which local rows exist). */
	rows: Map<number, string> | null;
	/** The server's own `counts` of that list: the numbers the website puts on its tabs. */
	counts: { pending: number; in_progress: number; completed: number } | null;
	/** Garments (booking + garment) with at least one alteration in that list: the website's "All" tab / "Total alterations" card. */
	garments?: number;
}

/**
 * A tab's number, exactly the website's. The status tabs count alterations (the server's `counts`); "All" counts garments, not the sum of
 * the three (a garment with two alterations is one on "All" but two on its status tab), so it can be lower than pending + in progress +
 * completed. Undefined until the server has answered, so a screen shows a placeholder and never a number worked out differently.
 */
export function alterationTotal(r: ServerAlterations, status: string): number | undefined {
	const c = r.counts;
	if (status === "all" && r.garments !== undefined) return r.garments;
	if (c) return status === "all" ? c.pending + c.in_progress + c.completed : c[status as "pending"] ?? 0;
	if (r.rows) { let n = 0; r.rows.forEach((s) => { if (status === "all" || s === status) n++; }); return n; }
	return undefined;
}

/**
 * The single source of every alteration count in the app (the Alterations tabs, the dashboard cards). Refetched when the filters change
 * or when the phone's own bookings change (a status was changed). Keeps the last answer while refetching, so numbers never flicker.
 */
export function useServerAlterations(query: AlterationQuery = {}, enabled = true): ServerAlterations {
	const groups = useAlterationGroups();
	const [state, setState] = useState<ServerAlterations>({ rows: null, counts: null });
	// The website adds the branch being worked in (`branch_id`) to every list it asks for, so its counts are that branch's. Same here:
	// an explicit branch filter wins, otherwise the signed-in scope (empty = all branches).
	const { branchId } = useScope();
	const key = JSON.stringify({ ...query, branch_id: query.branch_id || branchId });
	useEffect(() => {
		if (!enabled) return;
		let live = true;
		const t = setTimeout(() => {
			const q = JSON.parse(key);
			// The website's own request (first page of 20, no status) for its `counts`; the whole list for which rows exist.
			api.get("/alteration", { ...q, status: "", page: 1, limit: 20 })
				.then((r) => {
					const c = r?.message?.counts;
					if (live && c) setState((s) => ({ ...s, counts: { pending: Number(c.pending) || 0, in_progress: Number(c.in_progress) || 0, completed: Number(c.completed) || 0 } }));
				})
				.catch(() => {});
			api.list("/alteration", q)
				.then((r) => { if (live) setState((s) => ({ ...s, rows: new Map(r.map((x: any) => [Number(x.id), String(x.status)] as [number, string])) })); })
				.catch(() => {});
		}, 250);
		return () => { live = false; clearTimeout(t); };
	}, [key, enabled, groups]);
	// Garments that hold at least one alteration of the server's list, counted from the same ids the rows are built from.
	const garments = useMemo(() => {
		if (!state.rows) return undefined;
		const rows = state.rows;
		return groups.filter((g) => g.list.some((_, i) => { const id = alterationIds.get(`${g.b.id}|${g.it.gid}|${g.at[i]}`); return id !== undefined && rows.has(Number(id)); })).length;
	}, [groups, state.rows]);
	return useMemo(() => ({ ...state, garments }), [state, garments]);
}
