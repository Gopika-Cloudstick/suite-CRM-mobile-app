import { useSyncExternalStore } from "react";

// A tiny shared number: the measured height of a header that is pinned above the pager. The pages under
// it read it to leave exactly that much room at their top.
export function createHeightStore(initial: number) {
	let height = initial;
	const listeners = new Set<() => void>();
	return {
		set(h: number) {
			if (Math.abs(h - height) < 0.5) return;
			height = h;
			listeners.forEach((l) => l());
		},
		use() {
			return useSyncExternalStore(
				(cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
				() => height
			);
		}
	};
}
