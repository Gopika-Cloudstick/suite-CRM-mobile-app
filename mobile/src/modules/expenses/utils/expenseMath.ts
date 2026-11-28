import { PAY_MODES, TODAY } from "@/common/config/appConfig";
import { addDays, dfmt } from "@/common/utils/format";
import type { Expense } from "../types/expense.types";

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

const below1000 = (n: number): string => {
	const h = Math.floor(n / 100);
	const r = n % 100;
	const rest = r < 20 ? ONES[r] : TENS[Math.floor(r / 10)] + (r % 10 ? " " + ONES[r % 10] : "");
	return [h ? ONES[h] + " Hundred" : "", rest].filter(Boolean).join(" ");
};

/** An amount in words in the Indian system: "Six Thousand Four Hundred Rupees Only". */
export function amountInWords(amount: number): string {
	const total = Math.round(Math.abs(amount) * 100);
	const rupees = Math.floor(total / 100);
	const paise = total % 100;
	let n = rupees;
	const parts: string[] = [];
	const crore = Math.floor(n / 1e7); n %= 1e7;
	const lakh = Math.floor(n / 1e5); n %= 1e5;
	const thousand = Math.floor(n / 1e3); n %= 1e3;
	if (crore) parts.push(below1000(crore) + " Crore");
	if (lakh) parts.push(below1000(lakh) + " Lakh");
	if (thousand) parts.push(below1000(thousand) + " Thousand");
	if (n) parts.push(below1000(n));
	const r = parts.length ? parts.join(" ") : "Zero";
	return `${r} Rupees${paise ? " and " + below1000(paise) + " Paise" : ""} Only`;
}

export const monthStart = () => TODAY.slice(0, 8) + "01";

export const monthEnd = () => {
	const d = new Date(TODAY.slice(0, 4) + "-" + TODAY.slice(5, 7) + "-01T00:00:00");
	const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
	return `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, "0")}-${String(last.getDate()).padStart(2, "0")}`;
};

export const inRange = (d: string, from: string, to: string) => (!from || d >= from) && (!to || d <= to);

/** The period of a total, worded as the website words it: "01 Nov 2026 - 30 Nov 2026", "from 01 Nov 2026" ... */
export const rangeLabel = (from: string, to: string) => (from && to ? dfmt(from) + " - " + dfmt(to) : from ? "from " + dfmt(from) : to ? "up to " + dfmt(to) : "all dates");

/** The Monday of the week a day falls in. */
const weekStart = (iso: string) => {
	const dow = (new Date(iso + "T00:00:00").getDay() + 6) % 7;
	return addDays(iso, -dow);
};

/** Expenses grouped by week (Monday to Sunday), newest week first, with how many and how much. */
export function byWeek(list: Expense[]) {
	const m = new Map<string, { label: string; count: number; total: number }>();
	for (const e of list) {
		const k = weekStart(e.date);
		const row = m.get(k) ?? { label: "Week of " + dfmt(k).slice(0, 6), count: 0, total: 0 };
		row.count += 1;
		row.total += e.amount;
		m.set(k, row);
	}
	return [...m.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([, r]) => r);
}

/** "upi" -> "UPI", "bank_transfer" -> "Bank transfer": the label the payment modes are given everywhere else. */
export const modeLabel = (m: string) => PAY_MODES.find((x) => x[0] === m)?.[1] ?? m;
