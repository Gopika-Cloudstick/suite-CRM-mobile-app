import type { Role, SpecialKey, SpecialMap, Staff } from "@/modules/staff/types/staff.types";

/** Whether the signed-in person's role holds one of the extra permissions (approve discount, skip advance ...). A role that is switched off holds none. */
export function specialAllowed(staff: Staff[], roles: Role[], special: SpecialMap, userId: string, key: SpecialKey): boolean {
	const me = staff.find((x) => x.id === userId);
	const role = roles.find((r) => r.name === me?.role && r.active);
	return !!role && !!special[role.id]?.[key];
}
