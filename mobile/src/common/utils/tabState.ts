import { useSyncExternalStore } from "react";

// Which root tab is "current" for the footer highlight and the header title. One source of truth,
// written by the pager (live swipe position) and by taps.
// Pager pages in swipe order: exactly the four footer tabs. Delivery & Return (Pending, Delivered, Overdue, Returned) and
// Customers (Rental, Sale) switch their list inside their own page, so the pager never passes through extra pages.
export const TAB_NAMES = ["index", "bookings", "rentals", "customers", "more"] as const;
export const FOOTER_OF_PAGE = [0, 1, 2, 3, 4] as const; // page -> footer tab
export const PAGE_OF_FOOTER = [0, 1, 2, 3, 4] as const; // footer tab -> its page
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
	if (held) return;
	if (lock !== null) {
		if (index !== lock) return;
		clearLock();
	}
	set(index);
}

// The pager's committed index. It changes the instant a tap happens, long before the animation
// ends, so it must never override an active tap lock.
export function reportSettled(index: number) {
	settled = index;
	if (held || lock !== null) return;
	set(index);
}

// While More is open (and while it slides away) the pager sits underneath it and its layout can shift, which made it report
// a wrong page (Home) and left the header on Dashboard over the Customers page. Reports are ignored for that time, and the
// page the pager really settled on is shown again once More is gone.
let held = false;
let settled = 0;
export function holdTabs(on: boolean) {
	if (on) { held = true; return; }
	if (!held) return;
	held = false;
	set(settled);
}

// The page the pager has fully come to rest on, or -1 while it is sliding or being dragged. The header shows a page's action
// (the + button) only once its page is really there, so it never appears before you have arrived.
let landed = 0;
const landedListeners = new Set<() => void>();
export function setLanded(next: number) {
	if (next === landed) return;
	landed = next;
	landedListeners.forEach((l) => l());
}
export function useLanded() {
	return useSyncExternalStore((cb) => { landedListeners.add(cb); return () => { landedListeners.delete(cb); }; }, () => landed);
}

// The pager's live scroll position (in pages). The footer interpolates it natively for the highlight, so the highlight
// follows the finger frame by frame without a single JavaScript call per frame.
type PagerPosition = import("react-native").Animated.AnimatedInterpolation<number> | import("react-native").Animated.Value;
let position: PagerPosition | null = null;
const positionListeners = new Set<() => void>();
export function registerPosition(next: PagerPosition | null) {
	if (position === next) return;
	position = next;
	positionListeners.forEach((l) => l());
}
export function usePagerPosition() {
	return useSyncExternalStore((cb) => { positionListeners.add(cb); return () => { positionListeners.delete(cb); }; }, () => position);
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
// Every tap gets a number and only the newest one may move the pager, so a quick second tap (Pending, then Returned, then Delivered)
// always lands where the last tap asked, and an older delayed move can never run after it.
let jumpToken = 0;
let jumpTimer: ReturnType<typeof setTimeout> | null = null;
let animTimer: ReturnType<typeof setTimeout> | null = null;
let verifyTimer: ReturnType<typeof setTimeout> | null = null;
export function jumpToPage(index: number, params?: Record<string, string>) {
	const go = pagerJump;
	if (!go) return false;
	// Already on that page and nothing else is in flight: nothing to move, so no timers or animation switches are disturbed.
	if (!params && settled === index && !jumpTimer && !pendingMove && !verifyTimer) return true;
	const token = ++jumpToken;
	if (jumpTimer) { clearTimeout(jumpTimer); jumpTimer = null; }
	if (animTimer) { clearTimeout(animTimer); animTimer = null; }
	if (verifyTimer) { clearTimeout(verifyTimer); verifyTimer = null; }
	pendingMove = null;
	// A tap must never be lost: shortly after the move, if the pager is not on the page that was asked for (and no newer tap has
	// replaced this one), it is driven there again, with the slide off so it lands at once.
	verifyTimer = setTimeout(() => {
		verifyTimer = null;
		if (token !== jumpToken || params || settled === index) return;
		setPagerAnimated(false);
		pagerJump?.(index);
		animTimer = setTimeout(() => { animTimer = null; if (token === jumpToken) setPagerAnimated(true); }, 500);
	}, 700);
	// One page away (or a page with route params): the pager slides there as usual.
	if (params || Math.abs(index - settled) <= 1) {
		setPagerAnimated(true);
		return go(index, params);
	}
	// Further away (Bookings to Customers passes the four Delivery & Return queues): cut straight to the page. Sliding would show every
	// page on the way, and each of those is built as it passes. Animation is switched off first (it takes a moment to apply), the
	// pager is moved, and the slide is switched back on for swipes once the move is over.
	// The move waits for the pager's own confirmation that it is no longer animated (ackPagerAnimated), not for a guessed delay,
	// so a slow phone can never start the slide before animation is really off. A short timer is only the fallback.
	const move = () => {
		if (pendingMove) pendingMove = null;
		if (jumpTimer) { clearTimeout(jumpTimer); jumpTimer = null; }
		if (token !== jumpToken) return;
		pagerJump?.(index);
		animTimer = setTimeout(() => { animTimer = null; if (token === jumpToken) setPagerAnimated(true); }, 500);
	};
	setPagerAnimated(false);
	if (!ackedAnimated) move();
	else {
		pendingMove = move;
		jumpTimer = setTimeout(() => { jumpTimer = null; if (pendingMove === move) move(); }, 150);
	}
	return true;
}

// Called by the pager's layout each time it has rendered with a given animation setting.
let ackedAnimated = true;
let pendingMove: (() => void) | null = null;
export function ackPagerAnimated(value: boolean) {
	ackedAnimated = value;
	if (!value && pendingMove) pendingMove();
}

// Whether the pager slides when it changes page. A swipe always slides (it is the finger). A tap that lands more than one
// page away (Rentals to Customers, say) switches animation off for that one move, so the pager cuts straight to the page
// instead of sliding past every page in between, which showed as a flicker.
let animated = true;
const animListeners = new Set<() => void>();
export function setPagerAnimated(next: boolean) {
	if (next === animated) return;
	animated = next;
	// Switching animation back on invalidates the last "animation is off" confirmation until the pager has rendered again.
	if (next) ackedAnimated = true;
	animListeners.forEach((l) => l());
}
export function usePagerAnimated() {
	return useSyncExternalStore((cb) => { animListeners.add(cb); return () => { animListeners.delete(cb); }; }, () => animated);
}

// A finger on the pager always wins. Any delayed move from an earlier tap (the "make sure it landed" re-drive, the animation
// switch-back, a far jump waiting for the pager) is dropped, so it can never pull the pager back, or freeze it mid-slide, while you swipe.
export function cancelPendingJumps() {
	jumpToken++;
	pendingMove = null;
	if (jumpTimer) { clearTimeout(jumpTimer); jumpTimer = null; }
	if (verifyTimer) { clearTimeout(verifyTimer); verifyTimer = null; }
	if (animTimer) { clearTimeout(animTimer); animTimer = null; }
	clearLock();
	setPagerAnimated(true);
}

// Called once the pager is at rest: the header and footer are made to name the page that is really on screen, whatever the
// tap lock, an earlier report or a missed update said before. (Not while More is open: that hold lifts by itself.)
export function syncToPage(index: number) {
	settled = index;
	clearLock();
	if (held) return;
	set(index);
	setLanded(index);
}

// The layout calls this when a swipe ends, which is the moment the pager is at rest.
let resync: (() => void) | null = null;
export function registerResync(fn: (() => void) | null) { resync = fn; }
export function resyncPager() { resync?.(); }

