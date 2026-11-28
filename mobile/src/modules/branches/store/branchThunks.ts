import type { AppDispatch, RootState } from "@/store";
import { branchDeleted } from "./branchSlice";

/** What a branch still holds, as the website words it: a branch with any of these cannot be deleted. */
export function branchRecords(s: RootState, id: string): string[] {
	const used: [string, number][] = [
		["staff", s.staff.staff.filter((x) => x.branch === id).length],
		["garments", s.inventory.garments.filter((x) => x.branch === id).length],
		["bookings", s.bookings.bookings.filter((x) => x.branch === id).length],
		["customers", s.customers.customers.filter((x) => x.branch === id).length],
		["sales", s.sales.sales.filter((x) => x.branch === id).length],
		["enquiries", s.enquiries.enquiries.filter((x) => x.branch === id).length]
	];
	return used.filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`);
}

/** Deletes a branch that has no records; otherwise returns why it cannot be deleted. */
export const deleteBranch = (id: string) => (dispatch: AppDispatch, getState: () => RootState): string => {
	const s = getState();
	if (s.branches.branches.length <= 1) return "The last branch cannot be deleted";
	const used = branchRecords(s, id);
	if (used.length) return "This branch still has " + used.join(", ") + ", so it cannot be deleted. Mark it inactive instead.";
	dispatch(branchDeleted(id));
	return "";
};
