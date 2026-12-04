import { SPECIAL_KEYS, type PermissionMap, type Role, type SpecialKey, type SpecialMap, type Staff } from "../types/staff.types";

export const demoStaff: Staff[] = [
	{ id: "s1", name: "Priya Nair", role: "Sales", branch: "b1", active: true, phone: "9845011111", email: "priya@urbanclub.in", code: "UC-S001", joined: "2024-04-01", maxDiscount: 5, password: "password123" },
	{ id: "s2", name: "Rahul Verma", role: "Sales", branch: "b1", active: true, phone: "9845022222", email: "rahul@urbanclub.in", code: "UC-S002", joined: "2024-06-15", maxDiscount: 5, password: "password123" },
	{ id: "s3", name: "Anita Joseph", role: "Tailor", branch: "b1", active: true, phone: "9845033333", email: "anita@urbanclub.in", code: "UC-S003", joined: "2023-11-20", maxDiscount: 0, password: "password123" },
	{ id: "s4", name: "Karan Patel", role: "Branch manager", branch: "b1", active: true, phone: "9845000112", email: "karan@urbanclub.in", code: "UC-S004", joined: "2023-01-05", maxDiscount: 15, password: "password123" },
	{ id: "s5", name: "Imran Sheikh", role: "Tailor", branch: "b1", active: true, phone: "9845044444", email: "imran@urbanclub.in", code: "UC-S005", joined: "2024-09-02", maxDiscount: 0, password: "password123" },
	{ id: "s6", name: "Neha Kulkarni", role: "Sales", branch: "b2", active: false, phone: "9845055555", email: "neha@urbanclub.in", code: "UC-S006", joined: "2024-02-10", maxDiscount: 5, password: "password123" },
	{ id: "s7", name: "Manoj Kumar", role: "Branch manager", branch: "b2", active: true, phone: "9845077777", email: "manoj@urbanclub.in", code: "UC-S007", joined: "2024-02-01", maxDiscount: 15, password: "password123" },
	{ id: "s8", name: "Divya Rao", role: "Sales", branch: "b2", active: true, phone: "9845088888", email: "divya@urbanclub.in", code: "UC-S008", joined: "2024-06-10", maxDiscount: 5, password: "password123" },
	{ id: "s9", name: "Suresh Babu", role: "Branch manager", branch: "b3", active: true, phone: "9845099999", email: "suresh@urbanclub.in", code: "UC-S009", joined: "2024-08-20", maxDiscount: 15, password: "password123" },
	// The super admin has no branch: works across all of them, or picks one.
	{ id: "s10", name: "Admin User", role: "Super Admin", branch: "", active: true, phone: "9845000001", email: "admin@urbanclub.in", code: "UC-S010", joined: "2022-04-01", maxDiscount: 100, password: "password123" }
];

export const demoRoles: Role[] = [
	{ id: "ro0", name: "Super Admin", description: "Everything, across every branch. Fixed.", active: true, system: true },
	{ id: "ro1", name: "Admin", description: "Runs the business: all screens, all branches.", active: true },
	{ id: "ro2", name: "Branch manager", description: "Runs one branch; approves discounts there.", active: true },
	{ id: "ro3", name: "Sales", description: "Enquiries, customers, bookings, rentals and sales.", active: true },
	{ id: "ro4", name: "Tailor", description: "Works on alterations.", active: true },
	{ id: "ro5", name: "Accountant", description: "Invoices, discounts, expenses, accounts and reports.", active: true }
];

export const PERMISSION_MODULES = ["Enquiry", "Customer", "Customer Location", "Booking", "Rental", "Alteration", "Inventory", "Stock transfer", "Invoice", "Discount", "Sales", "Expense", "Account", "Report", "Branch", "Financial year", "Staff", "Role", "Setting"];

// What an accountant can see: the money side and the records it rests on. Changing: invoices, discounts, expenses, accounts, reports.
const ACCOUNTANT_VIEW = ["Customer", "Customer Location", "Booking", "Rental", "Invoice", "Discount", "Sales", "Expense", "Account", "Report"];
const ACCOUNTANT_CHANGE = ["Invoice", "Discount", "Expense", "Account", "Report"];

const ADMIN_ONLY = ["Account", "Role", "Setting", "Branch", "Financial year", "Staff", "Report", "Expense"];

export function buildDemoPermissions(): PermissionMap {
	const perms: PermissionMap = {};
	demoRoles.forEach((r) => {
		perms[r.id] = {};
		PERMISSION_MODULES.forEach((m) => {
			perms[r.id][m] = {
				view: r.id === "ro0" || r.id === "ro1" || r.id === "ro2" || (r.id === "ro3" && !ADMIN_ONLY.includes(m)) || (r.id === "ro4" && m === "Alteration") || (r.id === "ro5" && ACCOUNTANT_VIEW.includes(m)),
				change: r.id === "ro0" || r.id === "ro1" || (r.id === "ro2" && !["Role", "Setting"].includes(m)) || (r.id === "ro3" && ["Enquiry", "Customer", "Booking", "Rental", "Sales"].includes(m)) || (r.id === "ro4" && m === "Alteration") || (r.id === "ro5" && ACCOUNTANT_CHANGE.includes(m))
			};
		});
	});
	return perms;
}

// The extra permissions each role starts with: the two admin roles have all of them; a branch manager approves discounts, authorises
// removing a garment and may skip the advance; the others have none.
const SPECIAL_DEFAULTS: Record<string, SpecialKey[]> = {
	ro0: [...SPECIAL_KEYS],
	ro1: [...SPECIAL_KEYS],
	ro2: ["approve_discount", "authorize_booking_removal", "skip_advance"]
};

export function buildDemoSpecials(): SpecialMap {
	const out: SpecialMap = {};
	demoRoles.forEach((r) => {
		out[r.id] = Object.fromEntries(SPECIAL_KEYS.map((k) => [k, (SPECIAL_DEFAULTS[r.id] ?? []).includes(k)])) as Record<SpecialKey, boolean>;
	});
	return out;
}
