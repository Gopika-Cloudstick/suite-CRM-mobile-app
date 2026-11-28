import type { ColorName } from "@/common/theme/tokens";
import { titleCase } from "./format";

// Mirrors STATUS in mobile-design/index.html
export const STATUS: Record<string, [string, ColorName]> = {
	booked: ["Booked", "statusBooked"],
	ready_to_deliver: ["Ready to deliver", "statusReady"],
	delivered: ["Delivered", "statusDelivered"],
	returned: ["Returned", "statusReturned"],
	cancelled: ["Cancelled", "statusRetired"],
	scheduled: ["Scheduled", "statusBooked"],
	overdue: ["Overdue", "statusOverdue"],
	available: ["Available", "statusAvailable"],
	inspection: ["Inspection", "statusInspection"],
	alteration: ["Alteration", "statusInspection"],
	damaged: ["Damaged", "statusDamaged"],
	retired: ["Retired", "statusRetired"],
	pending: ["Pending", "warning"],
	in_progress: ["In progress", "statusReady"],
	completed: ["Completed", "success"],
	paid: ["Paid", "success"],
	partial: ["Partial", "warning"],
	active: ["Active", "success"],
	closed: ["Closed", "statusRetired"],
	changed: ["Changed", "statusInspection"],
	approved: ["Approved", "success"],
	rejected: ["Rejected", "danger"],
	new: ["New", "statusBooked"],
	followed_up: ["Followed up", "statusReady"],
	interested: ["Interested", "statusDelivered"],
	converted: ["Converted", "success"],
	lost: ["Lost", "danger"],
	sent: ["Sent", "success"],
	skipped: ["Skipped", "statusRetired"],
	failed: ["Failed", "danger"],
	settled: ["Settled", "success"]
};

export const statusOf = (key: string): [string, ColorName] => STATUS[key] ?? [titleCase(key), "statusRetired"];
