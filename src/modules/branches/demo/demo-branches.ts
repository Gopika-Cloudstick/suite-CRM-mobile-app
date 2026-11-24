import type { Branch, FinancialYear } from "../types/branch.types";

export const demoBranches: Branch[] = [
	{ id: "b1", name: "Indiranagar", code: "IND", city: "Bengaluru", phone: "9845000112", email: "indiranagar@urbanclub.in", gst: "29ABCDE1234F1Z5", deposit: true, depositPct: 20, manager: "Karan Patel", address: "12, 100 Feet Road, Indiranagar, Bengaluru 560038", prefix: "UCI" },
	{ id: "b2", name: "Koramangala", code: "KOR", city: "Bengaluru", phone: "9845000223", email: "koramangala@urbanclub.in", gst: "29ABCDE1234F1Z5", deposit: true, depositPct: 20, manager: "Meghna Rao", address: "5th Block, Koramangala, Bengaluru 560095", prefix: "UCK" },
	{ id: "b3", name: "Jayanagar", code: "JAY", city: "Bengaluru", phone: "9845000334", email: "jayanagar@urbanclub.in", gst: "29ABCDE1234F1Z5", deposit: false, depositPct: 0, manager: "Sunil Hegde", address: "4th Block, Jayanagar, Bengaluru 560011", prefix: "UCJ" }
];

export const demoFinancialYears: FinancialYear[] = [
	{ id: "f1", label: "2026-27", start: "2026-04-01", end: "2027-03-31", locked: false },
	{ id: "f2", label: "2025-26", start: "2025-04-01", end: "2026-03-31", locked: true }
];
