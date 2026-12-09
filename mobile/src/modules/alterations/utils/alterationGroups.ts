import { useMemo } from "react";

import { useBookings } from "@/common/hooks/useLookups";
import type { Alteration, AlterationStatus, Booking, BookingItem } from "@/modules/bookings/types/booking.types";
import { altGroupStatus, itemAlts } from "@/modules/bookings/utils/bookingMath";

/** One garment of a booking with all of its alterations, the way the website lists them. */
export interface AlterationGroup {
	key: string;
	b: Booking;
	it: BookingItem;
	/** The alterations this row shows: all of the garment's on "All", only the ones in the tab's status on a status tab. */
	list: Alteration[];
	/** Where each entry of `list` sits among all of the garment's alterations (what the edit / start / delete calls need). */
	at: number[];
	status: AlterationStatus;
	/** The last expected date among the alterations still open (or among all, when every one is done). */
	expected: string;
}

export function groupsOf(bookings: Booking[]): AlterationGroup[] {
	return bookings
		.filter((b) => b.status !== "cancelled")
		.flatMap((b) =>
			b.items
				.filter((it) => it.status !== "removed" && it.alt)
				.map((it) => {
					const list = itemAlts(it);
					const open = list.filter((a) => a.status !== "completed");
					const dues = (open.length ? open : list).map((a) => a.due).filter(Boolean).sort();
					return { key: `${b.id}:${it.gid}`, b, it, list, at: list.map((_, i) => i), status: altGroupStatus(list), expected: dues[dues.length - 1] ?? "" };
				})
		);
}

const lastDue = (list: Alteration[]) => list.map((a) => a.due).filter(Boolean).sort().pop() ?? "";

/**
 * What one status tab lists: a garment shows up on every tab where it has work, but carries only the alterations that are in that
 * status right now (a garment with one pending, one started and one finished alteration is on all three tabs, one alteration each).
 * "All" keeps the whole garment.
 */
export function groupsForStatus(groups: AlterationGroup[], status: string): AlterationGroup[] {
	if (status === "all") return groups;
	return groups.flatMap((g) => {
		const keep = g.list.map((_, i) => i).filter((i) => g.list[i].status === status);
		if (!keep.length) return [];
		const list = keep.map((i) => g.list[i]);
		// `at` stays the place on the whole garment, even when the group was already narrowed by a search or filter.
		return [{ ...g, list, at: keep.map((i) => g.at[i]), status: status as AlterationStatus, expected: lastDue(list) }];
	});
}

/**
 * Keeps, per garment, only the alterations that pass the test (search, tailor, dates), the way the website filters alteration by
 * alteration. Status and expected date are worked out again from what is left, so every row, count and tab is built from the same
 * alterations and "All" is always pending + in progress + completed.
 */
export function narrowGroups(groups: AlterationGroup[], keepAlt: (g: AlterationGroup, a: Alteration) => boolean): AlterationGroup[] {
	return groups.flatMap((g) => {
		const keep = g.list.map((_, i) => i).filter((i) => keepAlt(g, g.list[i]));
		if (!keep.length) return [];
		if (keep.length === g.list.length) return [g];
		const list = keep.map((i) => g.list[i]);
		const open = list.filter((a) => a.status !== "completed");
		return [{ ...g, list, at: keep.map((i) => g.at[i]), status: altGroupStatus(list), expected: lastDue(open.length ? open : list) }];
	});
}

export function useAlterationGroups() {
	const bookings = useBookings();
	return useMemo(() => groupsOf(bookings), [bookings]);
}

/** "Waist: take in 2 inch" - what one alteration is, in a line. */
export const altLabel = (a: Alteration) => [a.loc, a.req].filter(Boolean).join(": ") || "Alteration";

/**
 * How many alterations are in a status, counted one by one the way the website counts them (a garment with three alterations is three),
 * not one per garment row. "all" is every alteration, so it always equals pending + in progress + completed (the website's "All" tab
 * is exactly that sum).
 */
export const alterationCount = (groups: AlterationGroup[], status: string) =>
	groupsForStatus(groups, status).reduce((s, g) => s + g.list.length, 0);
