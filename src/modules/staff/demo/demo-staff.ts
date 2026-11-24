import type { PermissionMap, Role, Staff } from "../types/staff.types";

export const demoStaff: Staff[] = [
	{ id: "s1", name: "Priya Nair", role: "Sales", branch: "b1", active: true, phone: "9845011111" },
	{ id: "s2", name: "Rahul Verma", role: "Sales", branch: "b1", active: true, phone: "9845022222" },
	{ id: "s3", name: "Anita Joseph", role: "Tailor", branch: "b1", active: true, phone: "9845033333" },
	{ id: "s4", name: "Karan Patel", role: "Branch manager", branch: "b1", active: true, phone: "9845000112" },
	{ id: "s5", name: "Imran Sheikh", role: "Tailor", branch: "b1", active: true, phone: "9845044444" },
	{ id: "s6", name: "Neha Kulkarni", role: "Sales", branch: "b2", active: false, phone: "9845055555" }
];

export const demoRoles: Role[] = [
	{ id: "ro1", name: "Admin", active: true },
	{ id: "ro2", name: "Branch manager", active: true },
	{ id: "ro3", name: "Sales", active: true },
	{ id: "ro4", name: "Tailor", active: true }
];

export const PERMISSION_MODULES = ["Enquiry", "Customer", "Booking", "Rental", "Alteration", "Inventory", "Stock transfer", "Invoice", "Discount", "Sales", "Expense", "Account", "Report", "Branch", "Financial year", "Staff", "Role", "Setting"];

const ADMIN_ONLY = ["Account", "Role", "Setting", "Branch", "Financial year", "Staff", "Report", "Expense"];

export function buildDemoPermissions(): PermissionMap {
	const perms: PermissionMap = {};
	demoRoles.forEach((r) => {
		perms[r.id] = {};
		PERMISSION_MODULES.forEach((m) => {
			perms[r.id][m] = {
				view: r.id === "ro1" || r.id === "ro2" || (r.id === "ro3" && !ADMIN_ONLY.includes(m)) || (r.id === "ro4" && m === "Alteration"),
				change: r.id === "ro1" || (r.id === "ro2" && !["Role", "Setting"].includes(m)) || (r.id === "ro3" && ["Enquiry", "Customer", "Booking", "Rental", "Sales"].includes(m)) || (r.id === "ro4" && m === "Alteration")
			};
		});
	});
	return perms;
}
