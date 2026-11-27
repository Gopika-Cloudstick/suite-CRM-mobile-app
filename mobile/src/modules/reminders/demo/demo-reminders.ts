import type { Reminder } from "../types/reminder.types";

export const demoReminders: Reminder[] = [
	{ id: "r1", type: "overdue", channel: "whatsapp", status: "pending", booking: "BK-1046", to: "Rohan Kapoor", msg: "Hi Rohan, your rental BK-1046 was due on 21 Nov. Please return it today to avoid more late fees.", on: "2026-11-23" },
	{ id: "r2", type: "pickup", channel: "whatsapp", status: "pending", booking: "BK-1048", to: "Aarav Mehta", msg: "Hi Aarav, your outfit for BK-1048 is ready. Pickup tomorrow from 10:30 AM.", on: "2026-11-23" },
	{ id: "r3", type: "return_due", channel: "whatsapp", status: "pending", booking: "BK-1045", to: "Meera Iyer", msg: "Hi Meera, BK-1045 is due back on 25 Nov.", on: "2026-11-24" },
	{ id: "r4", type: "follow_up", channel: "email", status: "sent", booking: "BK-1044", to: "Vikram Shah", msg: "Thank you for renting with Urban Club! We hope to see you again.", on: "2026-11-16" },
	{ id: "r5", type: "return_due", channel: "whatsapp", status: "failed", booking: "BK-1044", to: "Vikram Shah", msg: "Hi Vikram, BK-1044 is due back tomorrow.", on: "2026-11-14" }
];
