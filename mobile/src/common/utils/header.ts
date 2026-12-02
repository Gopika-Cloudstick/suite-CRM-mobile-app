import { isValidElement, useSyncExternalStore, type ReactNode } from "react";

import { TAB_NAMES, getActiveTab, subscribeTab } from "@/common/utils/tabState";

export interface HeaderState {
	title: string;
	root: boolean;
	right?: ReactNode;
	route?: string;
}

// Two header actions are the same if they draw the same thing; the press handlers are ignored, because a page
// builds new ones on every render and that alone must not make the header redraw.
function sameNode(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => sameNode(x, b[i]));
	if (isValidElement(a) && isValidElement(b)) {
		if (a.type !== b.type || a.key !== b.key) return false;
		const pa = a.props as Record<string, unknown>;
		const pb = b.props as Record<string, unknown>;
		const keys = new Set([...Object.keys(pa), ...Object.keys(pb)]);
		for (const k of keys) {
			if (typeof pa[k] === "function" && typeof pb[k] === "function") continue;
			if (!sameNode(pa[k], pb[k])) return false;
		}
		return true;
	}
	return false;
}
const sameHeader = (a: HeaderState | null, b: HeaderState) => !!a && a.title === b.title && a.root === b.root && a.route === b.route && sameNode(a.right, b.right);

// Pager pages are mounted on first visit (and one page ahead), so a page that has not mounted yet has not published its
// header. These titles stand in for it, so a tap that jumps several pages still shows the right name straight away.
const PAGE_TITLES: Record<string, string> = { index: "Dashboard", bookings: "Bookings", rentals: "Delivery & Return", returns: "Delivery & Return", overdue: "Delivery & Return", returned: "Delivery & Return", customers: "Customers", salecustomers: "Customers" };

let current: HeaderState | null = null;
let resolved: HeaderState | null = null;
const rootHeaders = new Map<string, HeaderState>();
const listeners = new Set<() => void>();

function emit() {
	// While a pager tab is in front, the header follows the same tab the footer highlights.
	const onPager = current?.root && current.route !== "more";
	const name = TAB_NAMES[getActiveTab()];
	const followed = onPager ? rootHeaders.get(name) ?? (PAGE_TITLES[name] ? { title: PAGE_TITLES[name], root: true, route: name } : undefined) : undefined;
	const next = followed ?? current;
	if (next === resolved) return;
	// Same title, route and actions: keep what is on screen, so the bar is never re-notified for nothing.
	if (next && resolved && sameHeader(resolved, next)) { resolved = next; return; }
	resolved = next;
	listeners.forEach((l) => l());
}

subscribeTab(emit);

// The header lives once, above the navigator, so it stays put while pages slide under it.
// The focused screen publishes its title / actions here.
export function setHeader(next: HeaderState) {
	if (sameHeader(current, next) && (!next.root || !next.route || sameHeader(rootHeaders.get(next.route) ?? null, next))) {
		// Same content: keep the newest handlers without waking the header.
		current = next;
		if (next.root && next.route) rootHeaders.set(next.route, next);
		if (resolved && resolved.route === next.route) resolved = next;
		return;
	}
	current = next;
	if (next.root && next.route) rootHeaders.set(next.route, next);
	emit();
}

// Root tab pages that are mounted but not in front keep their header ready for the swipe.
export function registerRootHeader(next: HeaderState) {
	if (next.route) rootHeaders.set(next.route, next);
}

export function useHeaderStore() {
	return useSyncExternalStore(
		(cb) => {
			listeners.add(cb);
			return () => { listeners.delete(cb); };
		},
		() => resolved
	);
}
