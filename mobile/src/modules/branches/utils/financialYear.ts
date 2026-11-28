import { TODAY } from "@/common/config/appConfig";
import type { FinancialYear } from "../types/branch.types";

export type YearPeriod = "active" | "upcoming" | "ended";

/** Whether a year is the one running now, still to come, or over. */
export function periodOf(y: FinancialYear, today = TODAY): YearPeriod {
	return today < y.start ? "upcoming" : today > y.end ? "ended" : "active";
}

/** The year that contains the day: new bills, sales, bookings and expenses are recorded in it. */
export const yearFor = (years: FinancialYear[], date = TODAY) => years.find((y) => date >= y.start && date <= y.end);

/**
 * Why money records cannot be added or changed on this day, or "" when they can: no year covers it (billing, sales and
 * expenses are blocked until one does), or the year that covers it is locked.
 */
export function yearBlock(years: FinancialYear[], date = TODAY): string {
	const y = yearFor(years, date);
	if (!y) return "No financial year covers " + date + ". Add one in Financial Year before billing.";
	if (y.locked) return `Financial year ${y.label} is locked, so bills, payments, discounts, sales and expenses cannot be changed in it.`;
	return "";
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** The suggestion for a new year: the one after the last that ends, April to March. */
export function nextYear(years: FinancialYear[]): { label: string; start: string; end: string } {
	const last = years.map((y) => y.end).sort().pop();
	let s: number;
	if (last) {
		const d = new Date(last + "T00:00:00Z");
		d.setUTCDate(d.getUTCDate() + 1);
		s = d.getUTCMonth() >= 3 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
	} else {
		const d = new Date(TODAY + "T00:00:00Z");
		s = d.getUTCMonth() >= 3 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
	}
	return { label: `${s}-${String((s + 1) % 100).padStart(2, "0")}`, start: iso(new Date(Date.UTC(s, 3, 1))), end: iso(new Date(Date.UTC(s + 1, 2, 31))) };
}

/** The error in a year's label and dates, or "": all required, the end after the start, a new label, and no overlap with another year. */
export function yearProblem(f: { label: string; start: string; end: string }, years: FinancialYear[], selfId?: string): string {
	if (!f.label.trim()) return "Enter the year label, for example 2027-28";
	if (!f.start) return "Select the start date";
	if (!f.end) return "Select the end date";
	if (f.end <= f.start) return "End date must be after the start date";
	const others = years.filter((y) => y.id !== selfId);
	if (others.some((y) => y.label.trim().toLowerCase() === f.label.trim().toLowerCase())) return "A financial year with this label already exists";
	const clash = others.find((y) => f.start <= y.end && f.end >= y.start);
	if (clash) return `These dates overlap the financial year ${clash.label}`;
	return "";
}
