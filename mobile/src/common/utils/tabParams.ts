import { useSyncExternalStore } from "react";

// Values a card hands to a page of the main pager when it opens it (the Bookings status filter). They travel here, not in the URL:
// opening a page through a route with parameters made the router and the pager disagree about which page was current, and the
// next swipe back stalled. Now every tab opens by driving the pager itself.
type Params = Record<string, string>;
const store: Record<string, Params> = {};
const listeners = new Set<() => void>();

export function setTabParams(tab: string, params: Params) {
	store[tab] = params;
	listeners.forEach((l) => l());
}

const EMPTY: Params = {};
export function useTabParams(tab: string): Params {
	return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, () => store[tab] ?? EMPTY);
}
