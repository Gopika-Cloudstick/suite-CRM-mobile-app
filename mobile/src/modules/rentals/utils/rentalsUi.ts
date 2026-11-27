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

const top = createHeightStore(142);
export const setRentalsTopHeight = top.set;
export const useRentalsTopHeight = top.use;
