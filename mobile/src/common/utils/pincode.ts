// One rule for every PIN code field, as on the website: exactly six digits, nothing else.
export const PIN_LEN = 6;
export const cleanPin = (v: string) => v.replace(/\D/g, "").slice(0, PIN_LEN);
export const pinError = (v: string | undefined): string => {
	const t = (v ?? "").trim();
	return !t ? "PIN code is required" : /^\d{6}$/.test(t) ? "" : "PIN code must be exactly 6 digits";
};
