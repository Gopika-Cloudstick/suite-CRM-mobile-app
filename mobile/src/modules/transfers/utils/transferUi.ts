import { TODAY } from "@/common/config/appConfig";
import { addDays } from "@/common/utils/format";
import { outstanding, type Transfer } from "../types/transfer.types";

/** Out on loan and past the expected return day. */
export const isOverdue = (t: Transfer) => t.status === "active" && t.type === "temporary" && !!t.expected && t.expected < TODAY;

export const isDueToday = (t: Transfer) => t.status === "active" && t.type === "temporary" && t.expected === TODAY;

/** How many days ahead counts as "due soon" in the summary. */
export const DUE_SOON_DAYS = 7;

export const STATUS_OPTIONS: [string, string][] = [["scheduled", "Scheduled"], ["active", "Active"], ["returned", "Returned"], ["completed", "Completed"], ["cancelled", "Cancelled"]];
export const TYPE_OPTIONS: [string, string][] = [["temporary", "Temporary (will come back)"], ["permanent", "Permanent (changes home branch)"]];

/** Status filter: the real statuses plus two return-date views worked out from the expected date. */
export const DUE_TODAY = "due_today";
export const OVERDUE = "overdue";
export const FILTER_STATUS_OPTIONS: [string, string][] = [[DUE_TODAY, "Due today"], [OVERDUE, "Overdue"], ...STATUS_OPTIONS];

export const matchesStatus = (t: Transfer, status: string) => !status || (status === DUE_TODAY ? isDueToday(t) : status === OVERDUE ? isOverdue(t) : t.status === status);

/** The four numbers at the top of the page, over the transfers in view. */
export function summaryOf(rows: Transfer[]) {
	const loan = rows.filter((t) => t.status === "active" && t.type === "temporary");
	const soon = (t: Transfer) => !isOverdue(t) && t.expected >= TODAY && t.expected <= addDays(TODAY, DUE_SOON_DAYS);
	return {
		garmentsOnLoan: loan.filter((t) => t.kind === "garment").length,
		unitsOnLoan: loan.filter((t) => t.kind === "product").reduce((s, t) => s + outstanding(t), 0),
		overdue: loan.filter(isOverdue).length,
		dueToday: loan.filter(isDueToday).length,
		dueSoon: loan.filter(soon).length
	};
}
