import type { Staff, StaffType } from "../types/staff.types";

export const STAFF_TYPES: [StaffType, string][] = [
	["sales", "Sales"],
	["tailor", "Tailor"],
	["manager", "Manager"],
	["accountant", "Accountant"]
];

export const typeLabel = (t?: StaffType) => STAFF_TYPES.find((x) => x[0] === t)?.[1] ?? "-";

/** The permission role a new person of this type gets unless another is chosen (the website's "Default for this role"). */
export const DEFAULT_ROLE: Record<StaffType, string> = { sales: "Sales", tailor: "Tailor", manager: "Branch manager", accountant: "Accountant" };

/** What a role name usually means, for accounts saved before the type existed. */
const ROLE_TYPE: Record<string, StaffType> = { Sales: "sales", Tailor: "tailor", "Branch manager": "manager", Accountant: "accountant", Admin: "manager", "Super Admin": "manager" };

/** What the person does: the type saved with them, or what their role implies. */
export const staffTypeOf = (s: Pick<Staff, "role" | "type">): StaffType => s.type ?? ROLE_TYPE[s.role] ?? "sales";

/** Who counts as a person of this role: by role name, or by type (so a tailor on another permission role is still a tailor). Admins are never offered as sales staff. */
export const isRoleStaff = (s: Pick<Staff, "role" | "type">, role: string) => {
	if (s.role === role) return true;
	if (s.role === "Super Admin" || s.role === "Admin") return false;
	const t = ROLE_TYPE[role];
	return !!t && staffTypeOf(s) === t;
};

/** True only for a person whose permission role is Sales Staff ("Sales" or "Sales Staff"). Decided by role name alone, never by staff type: managers and admins can carry the default "sales" type but are not Sales Staff. */
export const isSalesStaff = (s: Pick<Staff, "role">) => /^sales(\s+staff)?$/i.test((s.role ?? "").trim());

/** True when a role name asked for means Sales Staff. */
export const isSalesRoleName = (role: string) => /^sales(\s+staff)?$/i.test(role.trim());
