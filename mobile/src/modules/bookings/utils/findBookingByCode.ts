import type { Garment } from "@/modules/inventory/types/inventory.types";
import type { Booking } from "../types/booking.types";

const LIVE: Booking["status"][] = ["booked", "ready_to_deliver", "delivered"];

// A scanned code is either a booking number or a garment barcode. For a garment, prefer the booking it is
// currently out on (or about to go out on); otherwise fall back to the most recent booking that held it.
export function findBookingByCode(code: string, garments: Garment[], bookings: Booking[]): Booking | undefined {
	const c = code.trim().toUpperCase();
	if (!c) return undefined;
	const direct = bookings.find((b) => b.id.toUpperCase() === c);
	if (direct) return direct;
	const g = garments.find((x) => x.bc.toUpperCase() === c);
	if (!g) return undefined;
	const holds = bookings.filter((b) => b.items.some((i) => i.gid === g.id && i.status !== "removed"));
	return holds.find((b) => LIVE.includes(b.status)) ?? holds[0];
}
