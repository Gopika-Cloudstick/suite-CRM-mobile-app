import { demoGarments } from "@/modules/inventory/demo/demo-garments";
import type { Alteration, Booking, BookingItem, Handover, HistoryEntry } from "../types/booking.types";

const TAX = 5;
const ADVANCE = 50;
const DEPOSIT_PCT = 20;

type PaySeed = [amt: number | "full", mode: string, date: string, ref?: string];
type DepSeed = [collected: number, late?: number, damage?: number, status?: "collected" | "settled"];

interface Seed {
	id: string;
	cust: string;
	items: { gid: string; acc?: string[]; alt?: Alteration | null; deliveredAt?: string | null; returnedAt?: string | null }[];
	booked: string;
	pickup: string;
	ptime: string;
	ret: string;
	actual?: string | null;
	status: Booking["status"];
	staff: string;
	branch?: string;
	invNo: string;
	invStatus?: "active" | "cancelled";
	pays: PaySeed[];
	dep?: DepSeed;
	handovers?: Handover[];
	history: HistoryEntry[];
}

function rentOf(it: BookingItem) {
	const g = demoGarments.find((x) => x.id === it.gid)!;
	return g.rent + it.acc.reduce((s, a) => s + g.acc.find((y) => y.id === a)!.price, 0);
}

function seedBooking(o: Seed): Booking {
	const items: BookingItem[] = o.items.map((it) => ({ gid: it.gid, acc: it.acc ?? [], alt: it.alt ?? null, deliveredAt: it.deliveredAt ?? null, returnedAt: it.returnedAt ?? null, status: "active" }));
	const sub = items.reduce((s, it) => s + rentOf(it), 0);
	const tax = Math.round(sub * TAX) / 100;
	const total = sub + tax;
	return {
		id: o.id,
		cust: o.cust,
		branch: o.branch ?? "b1",
		items,
		booked: o.booked,
		pickup: o.pickup,
		ptime: o.ptime,
		ret: o.ret,
		actual: o.actual ?? null,
		status: o.status,
		bulk: false,
		staff: o.staff,
		handledBy: "Karan Patel",
		notes: "",
		handovers: o.handovers ?? [],
		damages: [],
		history: o.history,
		deposit: o.dep ? { required: Math.round(sub * DEPOSIT_PCT) / 100, collected: o.dep[0], late: o.dep[1] ?? 0, damage: o.dep[2] ?? 0, status: o.dep[3] ?? "collected" } : null,
		invoice: {
			no: o.invNo,
			status: o.invStatus ?? "active",
			sub,
			discount: 0,
			tax,
			total,
			advance: Math.round(total * ADVANCE) / 100,
			date: o.booked,
			payments: o.pays.map((p) => ({ amt: p[0] === "full" ? total : p[0], mode: p[1], date: p[2], ref: p[3] ?? "" }))
		}
	};
}

const self = (kind: Handover["kind"], name: string, phone: string, staff: string): Handover => ({ kind, name, phone, self: true, idOk: true, notes: "", staff });

export const demoBookings: Booking[] = [
	seedBooking({ id: "BK-1049", cust: "c1", items: [{ gid: "g10", acc: ["a11"] }], booked: "2026-11-23", pickup: "2026-11-30", ptime: "11:00", ret: "2026-12-03", status: "booked", staff: "Rahul Verma", invNo: "INV-3022", pays: [[2100, "upi", "2026-11-23", "UPI-88231"]], dep: [0], history: [["Booking created", "2026-11-23 09:40", "Rahul Verma"], ["Invoice INV-3022 created", "2026-11-23 09:41", "Rahul Verma"], ["Payment ₹2,100 received (UPI)", "2026-11-23 09:42", "Rahul Verma"]] }),
	seedBooking({ id: "BK-1048", cust: "c1", items: [{ gid: "g1", acc: ["a1"], alt: { loc: "Trouser hem", req: "Shorten 1 inch", desc: "", tailor: "Anita Joseph", due: "2026-11-23", status: "completed" } }, { gid: "g3" }], booked: "2026-11-20", pickup: "2026-11-24", ptime: "10:30", ret: "2026-11-27", status: "ready_to_deliver", staff: "Priya Nair", invNo: "INV-3021", pays: [[2900, "card", "2026-11-20", "HDFC-4421"]], dep: [0], history: [["Booking created", "2026-11-20 12:10", "Priya Nair"], ["Invoice INV-3021 created", "2026-11-20 12:12", "Priya Nair"], ["Payment ₹2,900 received (Card)", "2026-11-20 12:14", "Priya Nair"], ["Alteration completed: Trouser hem", "2026-11-23 11:00", "Anita Joseph"], ["Marked ready to deliver", "2026-11-23 11:05", "Karan Patel"]] }),
	seedBooking({ id: "BK-1047", cust: "c2", items: [{ gid: "g5", acc: ["a8"], alt: { loc: "Blouse waist", req: "Take in 1.5 inch", desc: "Fitting done once", tailor: "Anita Joseph", due: "2026-11-24", status: "in_progress" } }], booked: "2026-11-19", pickup: "2026-11-25", ptime: "", ret: "2026-11-29", status: "booked", staff: "Rahul Verma", invNo: "INV-3020", pays: [[4200, "cash", "2026-11-19"]], dep: [0], history: [["Booking created", "2026-11-19 16:20", "Rahul Verma"], ["Invoice INV-3020 created", "2026-11-19 16:22", "Rahul Verma"], ["Payment ₹4,200 received (Cash)", "2026-11-19 16:23", "Rahul Verma"]] }),
	seedBooking({ id: "BK-1046", cust: "c3", items: [{ gid: "g4", acc: ["a6"], deliveredAt: "2026-11-18" }], booked: "2026-11-15", pickup: "2026-11-18", ptime: "12:00", ret: "2026-11-21", status: "delivered", staff: "Priya Nair", invNo: "INV-3019", pays: [["full", "upi", "2026-11-18", "UPI-77120"]], dep: [900], handovers: [self("pickup", "Rohan Kapoor", "9886077889", "Priya Nair")], history: [["Booking created", "2026-11-15 14:00", "Priya Nair"], ["Delivered to customer", "2026-11-18 12:05", "Priya Nair"]] }),
	seedBooking({ id: "BK-1045", cust: "c4", items: [{ gid: "g2", acc: ["a3"], deliveredAt: "2026-11-20" }, { gid: "g6", deliveredAt: "2026-11-20" }], booked: "2026-11-14", pickup: "2026-11-20", ptime: "09:30", ret: "2026-11-25", status: "delivered", staff: "Priya Nair", invNo: "INV-3018", pays: [["full", "card", "2026-11-20", "ICICI-5521"]], dep: [1740], handovers: [self("pickup", "Meera Iyer", "9742033210", "Priya Nair")], history: [["Booking created", "2026-11-14 10:00", "Priya Nair"], ["Delivered to customer", "2026-11-20 09:40", "Priya Nair"]] }),
	seedBooking({ id: "BK-1044", cust: "c5", items: [{ gid: "g7", acc: ["a9"], deliveredAt: "2026-11-12", returnedAt: "2026-11-15" }], booked: "2026-11-08", pickup: "2026-11-12", ptime: "", ret: "2026-11-15", actual: "2026-11-15", status: "returned", staff: "Karan Patel", invNo: "INV-3016", pays: [["full", "cash", "2026-11-12"]], dep: [1040, 0, 0, "settled"], handovers: [self("pickup", "Vikram Shah", "9036055120", "Karan Patel"), self("return", "Vikram Shah", "9036055120", "Karan Patel")], history: [["Booking created", "2026-11-08 17:00", "Karan Patel"], ["Delivered to customer", "2026-11-12 10:10", "Karan Patel"], ["Returned, deposit settled", "2026-11-15 18:30", "Karan Patel"]] }),
	seedBooking({ id: "BK-1043", cust: "c6", items: [{ gid: "g3" }], booked: "2026-11-05", pickup: "2026-11-10", ptime: "", ret: "2026-11-13", status: "cancelled", staff: "Rahul Verma", invNo: "INV-3014", invStatus: "cancelled", pays: [], history: [["Booking created", "2026-11-05 11:00", "Rahul Verma"], ["Booking cancelled: Customer changed plans", "2026-11-07 15:30", "Rahul Verma"]] }),
	seedBooking({ id: "BK-1050", branch: "b2", cust: "c8", items: [{ gid: "g13" }], booked: "2026-11-24", pickup: "2026-12-05", ptime: "10:00", ret: "2026-12-07", status: "booked", staff: "Divya Rao", invNo: "INV-3023", pays: [[3000, "upi", "2026-11-24", "UPI-9911"]], history: [["Booking created", "2026-11-24 10:15", "Manoj Kumar"]] })
];
