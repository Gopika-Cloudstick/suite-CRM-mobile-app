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
	const raw = mode === "percent" ? (sub * Math.min(v, 100)) / 100 : v / (1 + taxPct / 100);
	return round2(Math.min(raw, sub));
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
