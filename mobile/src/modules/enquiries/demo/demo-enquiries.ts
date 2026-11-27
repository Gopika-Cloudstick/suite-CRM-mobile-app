import type { Enquiry } from "../types/enquiry.types";

export const demoEnquiries: Enquiry[] = [
	{ id: "e1", received: "2026-11-22", code: "ENQ-0112", name: "Priya Sharma", phone: "9845098450", type: "event", subject: "Wedding reception", event: "2026-12-14", source: "whatsapp", cat: "Lehenga", date: "2026-12-12", qty: 1, status: "new", notes: "Wants maroon or red lehenga in size M.", by: "Priya Nair", followups: [] },
	{ id: "e2", received: "2026-11-20", code: "ENQ-0111", name: "Arjun Rao", phone: "9741122334", type: "garment", subject: "Navy Wool Suit", event: "", source: "walk_in", cat: "Suit", date: "2026-12-02", qty: 1, status: "followed_up", notes: "Needs by 2 Dec for a conference.", by: "Rahul Verma", followups: [["Called, will visit Saturday", "2026-11-21"]] },
	{ id: "e3", received: "2026-11-18", code: "ENQ-0110", name: "Neha Gupta", phone: "9900011223", type: "event", subject: "Reception gown", event: "2026-12-20", source: "phone", cat: "Gown", date: "2026-12-18", qty: 1, status: "interested", notes: "", by: "Priya Nair", followups: [] },
	{ id: "e4", received: "2026-11-08", code: "ENQ-0109", name: "Kabir Singh", phone: "9886600110", type: "garment", subject: "Ivory Sherwani", event: "", source: "walk_in", cat: "Sherwani", date: "2026-11-10", qty: 1, status: "converted", notes: "", by: "Rahul Verma", followups: [], booking: "BK-1045" },
	{ id: "e5", received: "2026-11-03", code: "ENQ-0108", name: "Tara Menon", phone: "9744400221", type: "garment", subject: "Black Tuxedo", event: "", source: "phone", cat: "Tuxedo", date: "2026-11-05", qty: 1, status: "lost", notes: "Went to another shop.", by: "Priya Nair", followups: [] }
];
