import { useState } from "react";

export function useOnOpen(open: boolean, reset: () => void) {
	const [prev, setPrev] = useState(open);
	if (open !== prev) {
		setPrev(open);
		if (open) reset();
	}
}
