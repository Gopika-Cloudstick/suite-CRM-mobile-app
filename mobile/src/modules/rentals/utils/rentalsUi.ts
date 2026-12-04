import { useSyncExternalStore } from "react";

import { createHeightStore } from "@/common/utils/heightStore";

// Search text shared by the four Delivery & Return pages and the pinned header that edits it.
let query = "";
const listeners = new Set<() => void>();

export function setRentalsQuery(q: string) {
	if (q === query) return;
	query = q;
	listeners.forEach((l) => l());
}

export function useRentalsQuery() {
	return useSyncExternalStore(
		(cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
		() => query
	);
}

// Which Delivery & Return list is showing (Pending, Delivered, Overdue, Returned). Plain state: choosing one is a re-render, never a navigation.
export type RentalQueueKey = "deliver" | "return" | "overdue" | "completed";
let queue: RentalQueueKey = "deliver";
const queueListeners = new Set<() => void>();
export function setRentalQueue(next: RentalQueueKey) {
	if (next === queue) return;
	queue = next;
	queueListeners.forEach((l) => l());
}
export function useRentalQueue() {
	return useSyncExternalStore((cb) => { queueListeners.add(cb); return () => { queueListeners.delete(cb); }; }, () => queue);
}

const top = createHeightStore(142);
export const setRentalsTopHeight = top.set;
export const useRentalsTopHeight = top.use;
