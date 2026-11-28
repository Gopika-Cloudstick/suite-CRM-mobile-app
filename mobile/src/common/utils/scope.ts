import type { SettingsState } from "@/modules/settings/types/settings.types";
import type { Staff } from "@/modules/staff/types/staff.types";

/**
 * Which branch(es) the signed-in person works in, the way the website does it.
 * - A BRANCH USER belongs to one branch (their staff record has a branch). They always work in that branch, there is no
 *   switcher, and everything they see (lists, totals, forms) is that branch only.
 * - A SUPER ADMIN has no branch. They may work in all branches together ("All branches", the default) or pick one.
 */
export interface Scope {
	/** The person belongs to one branch. */
	isBound: boolean;
	/** The branch being worked in; "" means all branches. */
	branchId: string;
	/** All branches at once (a super admin who has not picked one). */
	all: boolean;
	/** Only a super admin may change the branch. */
	canSwitch: boolean;
}

export function resolveScope(staff: Staff[], settings: SettingsState): Scope {
	const own = staff.find((x) => x.id === settings.userId)?.branch ?? "";
	const isBound = own !== "";
	const branchId = isBound ? own : settings.branchId;
	return { isBound, branchId, all: branchId === "", canSwitch: !isBound };
}

/** Whether a record belonging to this branch is inside the scope. */
export const inScope = (scope: Scope, branchId: string | undefined) => scope.branchId === "" || scope.branchId === (branchId ?? "");
