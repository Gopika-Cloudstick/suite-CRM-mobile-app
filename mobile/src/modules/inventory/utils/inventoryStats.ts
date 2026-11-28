import { TODAY } from "@/common/config/appConfig";
import { daysBetween } from "@/common/utils/format";
import type { Booking } from "@/modules/bookings/types/booking.types";
import type { Garment, GarmentStatus, Grade, MovementType } from "../types/inventory.types";

export const GSTAT: GarmentStatus[] = ["available", "booked", "ready_to_deliver", "delivered", "returned", "inspection", "alteration", "damaged", "retired"];

export const OUT_ON_RENT: GarmentStatus[] = ["booked", "ready_to_deliver", "delivered"];
export const NEEDS_ATTENTION: GarmentStatus[] = ["returned", "inspection", "alteration"];

export const GRADES: [Grade, string][] = [["A", "Grade A - Excellent (like new)"], ["B", "Grade B - Good (light wear)"], ["C", "Grade C - Fair (visible wear)"]];
export const gradeLabel = (g: Grade) => ({ A: "Grade A - Excellent", B: "Grade B - Good", C: "Grade C - Fair" })[g];

export const MOVEMENT_TYPES: MovementType[] = ["stock_in", "stock_out", "retired", "transfer_out", "transfer_in", "inspection_result", "status_change", "damaged", "repair_started", "repaired", "written_off"];

export const DAMAGE_LABEL: Record<string, string> = { reported: "Damaged", in_repair: "In repair", resolved: "Repaired", written_off: "Written off" };

const count = (list: Garment[], statuses: GarmentStatus[]) => list.filter((g) => statuses.includes(g.status)).length;

/** Stock counts of the garments in stock (removed ones are left out). */
export function stockSummary(all: Garment[]) {
	const list = all.filter((g) => g.active);
	const names = [...new Set(list.map((g) => g.cat))].sort((a, b) => a.localeCompare(b));
	return {
		total: list.length,
		available: count(list, ["available"]),
		out: count(list, OUT_ON_RENT),
		attention: count(list, NEEDS_ATTENTION),
		damaged: count(list, ["damaged"]),
		retired: count(list, ["retired"]),
		byCategory: names.map((name) => {
			const own = list.filter((g) => g.cat === name);
			return { name, available: count(own, ["available"]), out: count(own, OUT_ON_RENT), attention: count(own, NEEDS_ATTENTION), damaged: count(own, ["damaged"]), retired: count(own, ["retired"]), total: own.length };
		})
	};
}

/** The last day the garment went out on a booking (not a cancelled one), or "" when it never has. */
export function lastRented(gid: string, bookings: Booking[]): string {
	return bookings
		.filter((b) => b.status !== "cancelled" && b.pickup <= TODAY && b.items.some((i) => i.gid === gid && i.status !== "removed"))
		.map((b) => b.pickup)
		.sort()
		.pop() ?? "";
}

/** Days the garment has sat unused: since it was last rented, or since it was bought. */
export const daysUnused = (g: Garment, bookings: Booking[]) => Math.max(0, daysBetween(lastRented(g.id, bookings) || g.bought, TODAY));

/** The next free barcode of a branch: its prefix and the number after the highest one in use. */
export function nextBarcodes(garments: Garment[], prefix: string, n: number, digits = 4): string[] {
	const head = prefix + "-";
	const top = garments.filter((g) => g.bc.startsWith(head)).reduce((m, g) => Math.max(m, Number(g.bc.slice(head.length)) || 0), 0);
	return Array.from({ length: n }, (_, i) => head + String(top + 1 + i).padStart(digits, "0"));
}

const SHADES: Record<string, string> = { navy: "#1c2541", black: "#11131a", ivory: "#b09a6e", charcoal: "#3b4252", maroon: "#7a1f3d", teal: "#0f6b6d", emerald: "#13694d", beige: "#a8946a", blue: "#26418f", grey: "#6b7280", gray: "#6b7280", pink: "#c0508a", brown: "#6b4f3a", cream: "#d9c9a3", red: "#a8232a", green: "#2f7d4f", white: "#9aa3b2", gold: "#b8913a", purple: "#5b3a8c", orange: "#c9702b", yellow: "#c9a83a", peach: "#d98a6c", wine: "#5e1a2e", olive: "#6b6b2f", silver: "#8d95a3" };

/** The colour a garment shows in lists: the one its colour name suggests, else the one it had. */
export function shadeOf(color: string, fallback: string): string {
	const words = color.toLowerCase().split(/[\s/,-]+/).filter(Boolean);
	const hit = words.map((w) => SHADES[w]).find(Boolean);
	return hit ?? fallback;
}

export const movementLabel = (t: string) => t.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
