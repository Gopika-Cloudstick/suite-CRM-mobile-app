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

const top = createHeightStore(128);
export const setCustomersTopHeight = top.set;
export const useCustomersTopHeight = top.use;
