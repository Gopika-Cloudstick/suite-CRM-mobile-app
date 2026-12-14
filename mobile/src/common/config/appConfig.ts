// Today's date on the device, as YYYY-MM-DD (the shop's own day, not UTC).
const d = new Date();
const two = (n: number) => String(n).padStart(2, "0");
export const TODAY = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** Today's date read now, for checks that must stay right when the app is left open past midnight (TODAY is fixed at start-up). */
export const todayLocal = () => { const n = new Date(); return `${n.getFullYear()}-${two(n.getMonth() + 1)}-${two(n.getDate())}`; };

export const PAY_MODES: [string, string][] = [
	["cash", "Cash"],
	["card", "Card"],
	["upi", "UPI"],
	["bank_transfer", "Bank transfer"]
];

export const BANKS = ["HDFC Bank", "ICICI Bank", "SBI", "Axis Bank"];

export const DISCOUNT_REASONS: [string, string][] = [
	["loyalty", "Loyal or repeat customer"],
	["referral", "Referral"],
	["festival", "Festival or offer"],
	["defect", "Defect or service issue"],
	["staff", "Staff or family"],
	["price", "Price match"],
	["other", "Other"]
];

export const ID_RULES: Record<string, { len: number; re: RegExp; ph: string; hint: string; digits?: boolean }> = {
	"Aadhaar Card": { len: 12, re: /^\d{12}$/, ph: "123456789012", hint: "12 digits", digits: true },
	"PAN Card": { len: 10, re: /^[A-Z]{5}\d{4}[A-Z]$/, ph: "ABCDE1234F", hint: "5 letters, 4 digits, 1 letter" },
	"Voter ID": { len: 10, re: /^[A-Z]{3}\d{7}$/, ph: "ABC1234567", hint: "3 letters followed by 7 digits" },
	Passport: { len: 8, re: /^[A-Z]\d{7}$/, ph: "A1234567", hint: "1 letter followed by 7 digits" },
	Other: { len: 20, re: /^.{4,20}$/, ph: "", hint: "4 to 20 characters" }
};
