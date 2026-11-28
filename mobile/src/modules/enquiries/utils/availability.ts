import { TODAY } from "@/common/config/appConfig";
import { canBook } from "@/modules/bookings/utils/bookingMath";
import type { Booking } from "@/modules/bookings/types/booking.types";
import type { Garment } from "@/modules/inventory/types/inventory.types";
import type { Enquiry } from "../types/enquiry.types";

/**
 * Whether the garment asked about can be booked on the day it is needed (today when no day was given): Yes / No, or "-" when
 * the enquiry is about an event or about something that is not in stock. A garment picked from stock is followed by its id;
 * one that was typed is matched by name at the branch the enquiry was recorded at.
 */
export function availabilityOf(e: Enquiry, garments: Garment[], bookings: Booking[], buffer = 0): "Yes" | "No" | "-" {
	if (e.type !== "garment") return "-";
	const linked = e.garment ? garments.find((g) => g.id === e.garment) : undefined;
	const matches = linked ? [linked] : garments.filter((g) => g.branch === e.branch && g.name.toLowerCase() === e.subject.trim().toLowerCase());
	if (!matches.length) return "-";
	const day = e.date && e.date >= TODAY ? e.date : TODAY;
	return matches.some((g) => canBook(g, day, day, bookings, buffer)) ? "Yes" : "No";
}
