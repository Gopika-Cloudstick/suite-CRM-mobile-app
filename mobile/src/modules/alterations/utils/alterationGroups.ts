import { useMemo } from "react";

import { useBookings } from "@/common/hooks/useLookups";
import type { Alteration, AlterationStatus, Booking, BookingItem } from "@/modules/bookings/types/booking.types";
import { altGroupStatus, itemAlts } from "@/modules/bookings/utils/bookingMath";

/** One garment of a booking with all of its alterations, the way the website lists them. */
export interface AlterationGroup {
	key: string;
	b: Booking;
	it: BookingItem;
	list: Alteration[];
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
					return { key: `${b.id}:${it.gid}`, b, it, list, status: altGroupStatus(list), expected: dues[dues.length - 1] ?? "" };
				})
		);
}

export function useAlterationGroups() {
	const bookings = useBookings();
	return useMemo(() => groupsOf(bookings), [bookings]);
}

/** "Waist: take in 2 inch" - what one alteration is, in a line. */
export const altLabel = (a: Alteration) => [a.loc, a.req].filter(Boolean).join(": ") || "Alteration";
