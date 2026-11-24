import { useSyncExternalStore } from "react";

let current = "";
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

export function toast(message: string) {
	current = "";
	emit();
	current = message;
	emit();
}

export function clearToast(message: string) {
	if (current === message) {
		current = "";
		emit();
	}
}

export function useToastStore() {
	return useSyncExternalStore(
		(cb) => {
			listeners.add(cb);
			return () => listeners.delete(cb);
		},
		() => current
	);
}
