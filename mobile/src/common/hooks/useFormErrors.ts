import { useState } from "react";

import { toast } from "@/common/utils/toast";

/**
 * One validation behaviour for every form.
 *
 * `validate` reads the form's current state and returns a message for every field that is missing or invalid (keyed
 * by field). On submit all of them are shown together: every problem field is highlighted at once and one short toast
 * says how many. After that the errors are recomputed from the live values on every render, so a field's highlight
 * disappears the moment its value is valid. Pass `open` (a sheet's `visible`) so highlights start clean each time the
 * form is opened.
 */
export type FormErrors = Record<string, string | undefined>;

export function useFormErrors(validate: () => FormErrors, open: boolean = true) {
	const [tried, setTried] = useState(false);
	const [prev, setPrev] = useState(open);
	if (open !== prev) {
		setPrev(open);
		if (open) setTried(false);
	}
	const errors: FormErrors = tried ? validate() : {};

	/** Returns true when the form is valid. Otherwise highlights every problem field and returns false. */
	const check = (): boolean => {
		const n = Object.values(validate()).filter(Boolean).length;
		if (!n) return true;
		setTried(true);
		toast(n === 1 ? "Please fix the highlighted field" : "Please fix the " + n + " highlighted fields");
		return false;
	};
	return { errors, check };
}
