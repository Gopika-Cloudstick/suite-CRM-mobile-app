import { round2 } from "@/common/utils/discount";
import type { DiscountRequest } from "../types/discount.types";

export type ReportGroup = "daily" | "weekly" | "monthly";

const sum = (list: DiscountRequest[]) => round2(list.reduce((t, d) => t + d.amount, 0));
const avg = (list: DiscountRequest[]) => (list.length ? round2(list.reduce((t, d) => t + d.pct, 0) / list.length) : 0);

/** The day a request was asked. */
export const askedOn = (d: DiscountRequest) => d.at.slice(0, 10);

/** The period a day falls in: the day itself, the Monday its week starts on, or its month. */
export function periodOf(day: string, group: ReportGroup): string {
	if (group === "daily") return day;
	if (group === "monthly") return day.slice(0, 7);
	const t = Date.parse(day + "T00:00:00Z");
	const back = (new Date(t).getUTCDay() + 6) % 7;
	return new Date(t - back * 864e5).toISOString().slice(0, 10);
}

/** What each person asked for: how many, how they went, and how high they asked against their own limit. */
export function staffReport(list: DiscountRequest[], limitOf: (name: string) => number) {
	return [...new Set(list.map((d) => d.by))].sort((a, b) => a.localeCompare(b)).map((name) => {
		const mine = list.filter((d) => d.by === name);
		const approved = mine.filter((d) => d.status === "approved");
		const pending = mine.filter((d) => d.status === "pending");
		return {
			name,
			count: mine.length,
			approved: approved.length,
			approvedAmount: sum(approved),
			pending: pending.length,
			pendingAmount: sum(pending),
			rejected: mine.filter((d) => d.status === "rejected").length,
			avg: avg(approved),
			max: Math.max(...mine.map((d) => d.pct)),
			limit: limitOf(name)
		};
	});
}

/** The same by day, week or month, newest first. */
export function dateReport(list: DiscountRequest[], group: ReportGroup) {
	return [...new Set(list.map((d) => periodOf(askedOn(d), group)))].sort().reverse().map((period) => {
		const mine = list.filter((d) => periodOf(askedOn(d), group) === period);
		const approved = mine.filter((d) => d.status === "approved");
		const pending = mine.filter((d) => d.status === "pending");
		return { period, count: mine.length, approved: approved.length, approvedAmount: sum(approved), pending: pending.length, pendingAmount: sum(pending), rejected: mine.filter((d) => d.status === "rejected").length, avg: avg(approved) };
	});
}
