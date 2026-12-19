import { useMemo } from "react";

import { discountRights } from "@/common/utils/discount";
import { specialAllowed } from "@/common/utils/permissions";
import type { SpecialKey } from "@/modules/staff/types/staff.types";
import { inScope, resolveScope } from "@/common/utils/scope";
import { isRoleStaff, isSalesRoleName, isSalesStaff } from "@/modules/staff/utils/staffTypes";
import { useAppSelector } from "@/store/hooks";

export const useCfg = () => useAppSelector((s) => s.settings);

// The signed-in person's own discount limit, and whether they may approve discount requests.
export function useDiscountRights() {
	const staff = useAppSelector((s) => s.staff.staff);
	const settings = useAppSelector((s) => s.settings);
	const roles = useAppSelector((s) => s.staff.roles);
	const special = useAppSelector((s) => s.staff.special);
	return useMemo(() => discountRights(staff, settings, { roles, special }), [staff, settings, roles, special]);
}

// Which branch(es) the signed-in person works in: their own branch, or (super admin) all or the one they picked.
export function useScope() {
	const staff = useAppSelector((s) => s.staff.staff);
	const settings = useAppSelector((s) => s.settings);
	return useMemo(() => resolveScope(staff, settings), [staff, settings]);
}

// A test for "is this record's branch in my scope", for filtering lists and totals.
export function useInScope() {
	const scope = useScope();
	return useMemo(() => (branchId: string | undefined) => inScope(scope, branchId), [scope]);
}

// The branch new records go to by default: the one being worked in, or the first branch when working across all.
export function useBranch() {
	const { branchId } = useScope();
	const branches = useAppSelector((s) => s.branches.branches);
	return branches.find((b) => b.id === branchId) ?? branches[0];
}

export const useUser = () => useAppSelector((s) => s.settings.user);

// Records can carry the staff member as an id ("1") or already as a name. This always gives the name for display:
// an id is looked up in the staff list, anything else is shown as it is.
export function useStaffName() {
	const staff = useAppSelector((s) => s.staff.staff);
	return useMemo(() => (ref: string | undefined) => {
		if (!ref) return "";
		return staff.find((x) => x.id === String(ref))?.name ?? (/^\d+$/.test(ref) ? "" : ref);
	}, [staff]);
}

// What the signed-in person's role allows, from the Roles & Permissions screen: can("Invoice") = may view invoices,
// can("Invoice", "change") = may add or change them. A person whose role is switched off can do nothing.
export function useCan() {
	const staff = useAppSelector((s) => s.staff.staff);
	const roles = useAppSelector((s) => s.staff.roles);
	const perms = useAppSelector((s) => s.staff.perms);
	const userId = useAppSelector((s) => s.settings.userId);
	return useMemo(() => {
		const me = staff.find((x) => x.id === userId);
		const role = roles.find((r) => r.name === me?.role && r.active);
		return (module: string, key: "view" | "change" = "view") => !!role && !!perms[role.id]?.[module]?.[key];
	}, [staff, roles, perms, userId]);
}

// Categories (and the Inventory Setup tab that holds them) follow the role's Inventory permission alone, exactly like the website:
// whoever may view Inventory sees Setup, and only a role that may change Inventory gets its add / edit / delete buttons.
// Never decide this from a role's name or a staff type: a staff member's access is whatever their role was granted.
export function useCategoryAccess() {
	const can = useCan();
	return can("Inventory");
}

// The extra permissions of the signed-in person's role: useSpecial()("skip_advance").
export function useSpecial() {
	const staff = useAppSelector((s) => s.staff.staff);
	const roles = useAppSelector((s) => s.staff.roles);
	const special = useAppSelector((s) => s.staff.special);
	const userId = useAppSelector((s) => s.settings.userId);
	return useMemo(() => (key: SpecialKey) => specialAllowed(staff, roles, special, userId, key), [staff, roles, special, userId]);
}

export const useCustomers = () => useAppSelector((s) => s.customers.customers);

export const useGarments = () => useAppSelector((s) => s.inventory.garments);

/** Pieces in stock for each accessory (by id). An accessory the server gave no stock for is left out, so it is not limited. */
export function useAccessoryStock() {
	const list = useAppSelector((s) => s.inventory.accessories);
	return useMemo(() => Object.fromEntries(list.filter((a) => a.available != null).map((a) => [a.id, a.available as number])) as Record<string, number>, [list]);
}

/** The accessories of the branch(es) being worked in: every branch keeps its own, so a branch user sees only theirs. */
export function useScopedAccessories() {
	const all = useAppSelector((s) => s.inventory.accessories);
	const inBranch = useInScope();
	return useMemo(() => all.filter((a) => !a.branch || inBranch(a.branch)), [all, inBranch]);
}

// The records of the branch(es) being worked in. Use these for lists and totals; use the plain hooks above to look a
// record up by its id.
export function useScopedGarments() {
	const all = useGarments();
	const inBranch = useInScope();
	// A garment deleted from stock (inactive) is gone from every list; bookings that used it still find it by id.
	return useMemo(() => all.filter((g) => g.active && inBranch(g.branch)), [all, inBranch]);
}

export function useScopedCustomers() {
	const all = useCustomers();
	const inBranch = useInScope();
	return useMemo(() => all.filter((c) => inBranch(c.branch)), [all, inBranch]);
}

export function useScopedExpenses() {
	const all = useAppSelector((s) => s.expenses.expenses);
	const inBranch = useInScope();
	return useMemo(() => all.filter((e) => inBranch(e.branch)), [all, inBranch]);
}

// Reminders belong to a booking, so they follow that booking's branch.
export function useScopedReminders() {
	const all = useAppSelector((s) => s.reminders.reminders);
	const bookings = useBookings();
	return useMemo(() => all.filter((r) => bookings.some((b) => b.id === r.booking)), [all, bookings]);
}

// Every booking, whatever the branch. Use this to look a booking up by its number.
export const useAllBookings = () => useAppSelector((s) => s.bookings.bookings);

// The bookings in the branch(es) being worked in.
export function useBookings() {
	const all = useAllBookings();
	const inBranch = useInScope();
	return useMemo(() => all.filter((b) => inBranch(b.branch)), [all, inBranch]);
}

export function useCustomer(id: string) {
	return useCustomers().find((c) => c.id === id);
}

export function useGarment(id: string) {
	return useGarments().find((g) => g.id === id);
}

export function useBooking(id: string) {
	return useAllBookings().find((b) => b.id === id);
}

// THE one source for every "Staff" filter dropdown. Active staff of the branch picked in the filter (`branchId`); with
// none picked, the branch(es) being worked in. A staff member of another branch is never listed. Returns people, so
// callers can map to [name, name] or ids as they need.
export function useBranchStaff(branchId?: string) {
	const staff = useAppSelector((s) => s.staff.staff);
	const inBranch = useInScope();
	return useMemo(
		() => staff.filter((s) => s.active && s.name && (branchId ? s.branch === branchId : inBranch(s.branch || undefined))).sort((a, b) => a.name.localeCompare(b.name)),
		[staff, branchId, inBranch],
	);
}

/** Unique, sorted names from useBranchStaff, as [value, label] options for a SelectField. */
export function useBranchStaffOptions(branchId?: string): [string, string][] {
	const list = useBranchStaff(branchId);
	return useMemo(() => [...new Set(list.map((s) => s.name))].map((n) => [n, n] as [string, string]), [list]);
}

// Staff to choose from (a sales person, a tailor). With no role given this is Sales Staff only: managers are never listed. They belong to the branch the work is for: pass that branch (a booking's,
// a sale's); without one, the branch(es) being worked in. Nobody sees another branch's staff.
export function useSalesStaff(role?: string, branchId?: string) {
	const staff = useAppSelector((s) => s.staff.staff);
	const inBranch = useInScope();
	return useMemo(
		() => staff.filter((s) => s.active && (role && !isSalesRoleName(role) ? isRoleStaff(s, role) : isSalesStaff(s)) && (branchId ? s.branch === branchId : inBranch(s.branch))),
		[staff, role, branchId, inBranch],
	);
}
