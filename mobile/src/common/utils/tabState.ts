import { useSyncExternalStore } from "react";

// Which root tab is "current" for the footer highlight and the header title. One source of truth,
// written by the pager (live swipe position) and by taps.
// Pager pages in swipe order. Home is one page, Delivery & Return is four (Pending, Delivered, Overdue, Returned) and Customers is two (Rental, Sale); the footer shows each group as one tab.
export const TAB_NAMES = ["index", "bookings", "rentals", "returns", "overdue", "returned", "customers", "salecustomers", "more"] as const;
export const FOOTER_OF_PAGE = [0, 1, 2, 2, 2, 2, 3, 3, 4] as const; // page -> footer tab
export const PAGE_OF_FOOTER = [0, 1, 2, 6, 8] as const; // footer tab -> its first page
let active = 0;
export const getActiveTab = () => active;

let lock: number | null = null;
// A tap (footer, tab name, a card) moves the pager on purpose, possibly across several pages. Anything else that
// changes the page is a finger, and a finger moves one page at a time.
let programmaticUntil = 0;
export const isProgrammaticMove = () => Date.now() < programmaticUntil;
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
	programmaticUntil = Date.now() + 1500;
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

// The pager registers its own navigator here, so the page names above it (Overview / Your work, the Delivery & Return
// queues, Rental / Sale) and the footer switch pages by driving the pager directly rather than through a URL lookup.
type PagerJump = (index: number, params?: Record<string, string>) => boolean;
let pagerJump: PagerJump | null = null;
export function registerPager(fn: PagerJump | null) {
	pagerJump = fn;
}
export function jumpToPage(index: number, params?: Record<string, string>) {
	return pagerJump ? pagerJump(index, params) : false;
}

// Whether the pager slides when it changes page. A swipe always slides (it is the finger). A tap that lands more than one
// page away (Rentals to Customers, say) switches animation off for that one move, so the pager cuts straight to the page
// instead of sliding past every page in between, which showed as a flicker.
let animated = true;
const animListeners = new Set<() => void>();
export function setPagerAnimated(next: boolean) {
	if (next === animated) return;
	animated = next;
	animListeners.forEach((l) => l());
}
export function usePagerAnimated() {
	return useSyncExternalStore((cb) => { animListeners.add(cb); return () => { animListeners.delete(cb); }; }, () => animated);
}
