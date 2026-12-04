import { useSyncExternalStore } from "react";

import { createHeightStore } from "@/common/utils/heightStore";

// Search text shared by the Rental and Sale customers pages and the pinned header that edits it.
let query = "";
const listeners = new Set<() => void>();

export function setCustomersQuery(q: string) {
	if (q === query) return;
	query = q;
	listeners.forEach((l) => l());
}

export function useCustomersQuery() {
	return useSyncExternalStore(
		(cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
		() => query
	);
}

// Which customers list is showing (Rental or Sale). Plain state, not a page.
export type CustomerKind = "rental" | "sale";
let kind: CustomerKind = "rental";
const kindListeners = new Set<() => void>();
export function setCustomerKind(next: CustomerKind) {
	if (next === kind) return;
	kind = next;
	kindListeners.forEach((l) => l());
}
export function useCustomerKind() {
	return useSyncExternalStore((cb) => { kindListeners.add(cb); return () => { kindListeners.delete(cb); }; }, () => kind);
}

const top = createHeightStore(128);
export const setCustomersTopHeight = top.set;
export const useCustomersTopHeight = top.use;

// Filters of the two customer lists (branch, registered between two days, pending payments only), kept apart from the page
// so the filter sheet and both lists see the same choice.
export interface CustomerFilters {
	branch: string;
	from: string;
	to: string;
	pending: boolean;
}
export const noCustomerFilters: CustomerFilters = { branch: "", from: "", to: "", pending: false };
let filters = noCustomerFilters;
const filterListeners = new Set<() => void>();

export function setCustomerFilters(f: CustomerFilters) {
	filters = f;
	filterListeners.forEach((l) => l());
}

export function useCustomerFilters() {
	return useSyncExternalStore(
		(cb) => { filterListeners.add(cb); return () => { filterListeners.delete(cb); }; },
		() => filters
	);
}

export const customerFilterCount = (f: CustomerFilters) => [f.branch, f.from, f.to, f.pending ? "p" : ""].filter(Boolean).length;
