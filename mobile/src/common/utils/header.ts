import { useSyncExternalStore, type ReactNode } from "react";

import { TAB_NAMES, getActiveTab, subscribeTab } from "@/common/utils/tabState";

export interface HeaderState {
	title: string;
	root: boolean;
	right?: ReactNode;
	route?: string;
}

let current: HeaderState | null = null;
let resolved: HeaderState | null = null;
const rootHeaders = new Map<string, HeaderState>();
const listeners = new Set<() => void>();

function emit() {
	// While a pager tab is in front, the header follows the same tab the footer highlights.
	const onPager = current?.root && current.route !== "more";
	const followed = onPager ? rootHeaders.get(TAB_NAMES[getActiveTab()]) : undefined;
	const next = followed ?? current;
	if (next === resolved) return;
	resolved = next;
	listeners.forEach((l) => l());
}

subscribeTab(emit);

// The header lives once, above the navigator, so it stays put while pages slide under it.
// The focused screen publishes its title / actions here.
export function setHeader(next: HeaderState) {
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
