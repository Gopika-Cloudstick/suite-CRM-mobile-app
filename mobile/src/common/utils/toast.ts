import { useSyncExternalStore } from "react";

let current = "";
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

// Pass a list to show every problem at once (one per line), e.g. all the invalid fields of a form.
export function toast(message: string | string[]) {
	current = "";
	emit();
	current = Array.isArray(message) ? message.join("\n") : message;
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
