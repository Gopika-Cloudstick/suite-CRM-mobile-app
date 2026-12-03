import type { SettingsState } from "@/modules/settings/types/settings.types";
import type { Role, SpecialMap, Staff } from "@/modules/staff/types/staff.types";
import { specialAllowed } from "@/common/utils/permissions";

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * The discount on a bill, before tax, the way the website works it out.
 * - A percentage is taken off the subtotal (never more than 100%).
 * - A fixed amount is what the customer saves in the end, tax included: it is divided by (1 + tax) to get the
 *   amount taken off the subtotal. Either way it can never be more than the subtotal.
 */
export function resolveDiscount(sub: number, mode: "percent" | "amount", value: number, taxPct: number): number {
	const v = Math.max(value, 0);
	if (mode === "percent") return round2(Math.min((sub * Math.min(v, 100)) / 100, sub));
	return round2(Math.min(exactPreTax(sub, v, taxPct), sub));
}

// The bill's total for a taxable amount, rounded the way the bill is: the amount, then its tax, each to the paisa.
const totalOf = (base: number, taxPct: number) => round2(round2(base) + round2((round2(base) * taxPct) / 100));

// A fixed discount is what the customer saves in the end, tax included, so the amount taken off the subtotal is the entered
// figure divided by (1 + tax). Rounded to the paisa on its own that is a little off (100 / 1.18 = 84.75 takes 100.01 off the
// total), so the paisa value that makes the total fall by exactly the entered amount is chosen.
function exactPreTax(sub: number, entered: number, taxPct: number): number {
	const ideal = round2(entered / (1 + taxPct / 100));
	const before = totalOf(sub, taxPct);
	// Of the neighbouring paise values, the one whose drop in the total is closest to the entered amount (exact whenever one exists).
	let best = Math.min(ideal, sub);
	let bestGap = Infinity;
	for (const step of [0, -1, 1, -2, 2, -3, 3]) {
		const c = round2(ideal + step / 100);
		if (c < 0 || c > sub) continue;
		const gap = Math.abs(before - totalOf(sub - c, taxPct) - entered);
		if (gap < bestGap - 0.00001) { best = c; bestGap = gap; }
	}
	return best;
}

/** The same discount as a percentage of the subtotal (what the limit is compared with). */
export const discountPct = (sub: number, amount: number) => (sub > 0 ? (amount / sub) * 100 : 0);

const APPROVER_ROLES = ["Super Admin", "Admin", "Branch manager"];

/** Who is signed in, and what they may do with discounts. Admin has no limit; others have their own maximum. */
export function discountRights(staff: Staff[], settings: SettingsState, perm?: { roles: Role[]; special: SpecialMap }): { limit: number; canApprove: boolean; user: string; role: string } {
	const me = staff.find((x) => x.id === settings.userId);
	const role = me?.role ?? "";
	return {
		limit: role === "Admin" || role === "Super Admin" ? 100 : me?.maxDiscount ?? settings.discountLimit,
		// Whoever holds "can approve discount" may decide requests (before roles were editable it was the managers and admins).
		canApprove: perm ? specialAllowed(staff, perm.roles, perm.special, settings.userId, "approve_discount") : APPROVER_ROLES.includes(role),
		user: settings.user,
		role,
	};
}
