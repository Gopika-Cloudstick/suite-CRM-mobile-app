import { useEffect, useState } from "react";

import type { Paged } from "../types/location.types";

interface Result<T> {
	/** The key this answer belongs to; an answer for an older key is never shown as the current one. */
	id: string;
	rows: T[];
	total: number | null;
	totalPages?: number;
	page: number;
	error: string;
}

const why = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

/**
 * A server-paged list: page 1 loads whenever `key` changes (a filter was edited or the list was refreshed) and `more()` appends the
 * next page. Every answer carries the key it was asked for, so one that arrives after the filters changed again is dropped.
 * While a new key loads, the previous rows stay on screen instead of flashing empty.
 */
export function usePagedList<T>(key: string, fetchPage: (page: number) => Promise<Paged<T>>, size: number) {
	const [res, setRes] = useState<Result<T> | null>(null);
	const [loadingMore, setLoadingMore] = useState(false);
	const [attempt, setAttempt] = useState(0);
	const id = `${key}#${attempt}`;

	useEffect(() => {
		let live = true;
		fetchPage(1)
			.then((r) => { if (live) setRes({ id, rows: r.data, total: r.total, totalPages: r.totalPages, page: 1, error: "" }); })
			.catch((e) => { if (live) setRes({ id, rows: [], total: null, page: 1, error: why(e, "Could not load the list") }); });
		return () => { live = false; };
		// `key` already holds every input of fetchPage.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [id]);

	const current = res && res.id === id ? res : null;
	const shown = current ?? res;
	const rows = shown?.rows ?? [];
	const total = shown?.total ?? null;
	const loading = !current;
	const hasMore = !!current && (current.totalPages !== undefined ? current.page < current.totalPages : total !== null && rows.length < total && rows.length >= current.page * size);

	const more = () => {
		if (!current || loadingMore || !hasMore) return;
		const next = current.page + 1;
		setLoadingMore(true);
		fetchPage(next)
			.then((r) => setRes((c) => (c && c.id === id ? { ...c, rows: [...c.rows, ...r.data], total: r.total, totalPages: r.totalPages ?? c.totalPages, page: next } : c)))
			.catch((e) => setRes((c) => (c && c.id === id ? { ...c, error: why(e, "Could not load more") } : c)))
			.finally(() => setLoadingMore(false));
	};

	return { rows, total, loading, loadingMore, error: current?.error ?? "", hasMore, more, retry: () => setAttempt((n) => n + 1) };
}

/**
 * A single value loaded from the server for `key`, with the same drop-stale-answers rule. While the same filters reload (pull to
 * refresh, Retry) the last answer stays; once the filters themselves change, an answer for the old ones is never shown, so a count can
 * not keep showing the figure of another branch.
 */
export function useLoaded<T>(key: string, load: () => Promise<T>, attempt = 0) {
	const [res, setRes] = useState<{ key: string; id: string; data: T | null; error: string } | null>(null);
	const id = `${key}#${attempt}`;
	useEffect(() => {
		let live = true;
		load()
			.then((data) => { if (live) setRes({ key, id, data, error: "" }); })
			.catch((e) => { if (live) setRes({ key, id, data: null, error: why(e, "Could not load") }); });
		return () => { live = false; };
		// `key` already holds every input of load.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [id]);
	const current = res && res.id === id ? res : null;
	const shown = current ?? (res && res.key === key ? res : null);
	return { data: shown?.data ?? null, error: current?.error ?? "", loading: !current };
}
