import { useSyncExternalStore } from "react";

// Which root tab is "current" for the footer highlight and the header title. One source of truth,
// written by the pager (live swipe position) and by taps.
// Pager pages in swipe order. Home is two pages (Overview, Your work) Delivery & Return is four (Pending, Delivered, Overdue, Returned) and Customers is two (Rental, Sale); the footer shows each group as one tab.
export const TAB_NAMES = ["index", "work", "bookings", "rentals", "returns", "overdue", "returned", "customers", "salecustomers", "more"] as const;
export const FOOTER_OF_PAGE = [0, 0, 1, 2, 2, 2, 2, 3, 3, 4] as const; // page -> footer tab
export const PAGE_OF_FOOTER = [0, 2, 3, 7, 9] as const; // footer tab -> its first page
let active = 0;
export const getActiveTab = () => active;

let lock: number | null = null;
let lockTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function set(next: number) {
	if (next === active) return;
	active = next;
	listeners.forEach((l) => l());
}

function clearLock() {
	lock = null;
	if (lockTimer) clearTimeout(lockTimer);
	lockTimer = null;
}

// A tap highlights its target at once; every page the pager passes through on the way is ignored
// until it actually arrives (or a short timeout, if it never has to move).
export function pressTab(index: number) {
	lock = index;
	if (lockTimer) clearTimeout(lockTimer);
	lockTimer = setTimeout(clearLock, 900);
	set(index);
}

// Live pager position (rounded). Releases the tap lock once the target page is reached.
export function reportPosition(index: number) {
	if (lock !== null) {
		if (index !== lock) return;
		clearLock();
	}
	set(index);
}

// The pager's committed index. It changes the instant a tap happens, long before the animation
// ends, so it must never override an active tap lock.
export function reportSettled(index: number) {
	if (lock !== null) return;
	set(index);
}

export function subscribeTab(cb: () => void) {
	listeners.add(cb);
	return () => { listeners.delete(cb); };
}

export function useActiveTab() {
	return useSyncExternalStore(subscribeTab, getActiveTab);
}

// The current page, reduced to something coarser (a segment index, "is this my section"). The component only
// re-renders when that result changes, not on every page the pager passes, so a swipe is not a re-render per page.
export function useActiveTabBy<T extends string | number | boolean>(pick: (page: number) => T) {
	return useSyncExternalStore(subscribeTab, () => pick(active));
}
