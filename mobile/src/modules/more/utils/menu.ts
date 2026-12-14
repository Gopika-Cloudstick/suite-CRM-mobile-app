import type { Href } from "expo-router";

import type { IconName } from "@/common/components/ui/Icon";

export interface MenuItem {
	href: Href;
	icon: IconName;
	label: string;
	/** The permission module that must be viewable for this entry to be offered; with a list, any one of them is enough. */
	module: string | string[];
}

/** True when the role may view the entry's module (or, for a list, any one of them). */
export const menuItemAllowed = (item: MenuItem, can: (module: string) => boolean) => (Array.isArray(item.module) ? item.module : [item.module]).some((m) => can(m));

export interface MenuGroup {
	title: string;
	items: MenuItem[];
}

export const MENU: MenuGroup[] = [
	{ title: "Operations", items: [
		{ href: "/enquiries", icon: "inbox", label: "Enquiries", module: "Enquiry" },
		{ href: "/alterations", icon: "scissors", label: "Alterations", module: "Alteration" },
		{ href: "/reminders", icon: "bell", label: "Reminders", module: "Rental" },
		{ href: "/inventory", icon: "box", label: "Inventory", module: "Inventory" },
		{ href: "/transfers", icon: "truck", label: "Stock Transfers", module: "Stock transfer" }
	] },
	{ title: "Finance", items: [
		{ href: "/invoices", icon: "receipt", label: "Invoices", module: "Invoice" },
		{ href: "/sales", icon: "bag", label: "Sales", module: "Sales" },
		{ href: "/expenses", icon: "wallet", label: "Expenses", module: "Expense" },
		{ href: "/accounts", icon: "bank", label: "Accounts", module: "Account" }
	] },
	{ title: "Insights", items: [
		{ href: "/rentals-staff", icon: "users", label: "Rentals and Staff", module: "Report" },
		{ href: "/my-performance", icon: "chart", label: "My Performance", module: ["Sales", "Booking", "Invoice", "Discount"] },
		{ href: "/reports", icon: "chart", label: "Reports", module: "Report" },
		{ href: "/customer-locations", icon: "pin", label: "Customer Locations", module: "Customer Location" }
	] },
	{ title: "Administration", items: [
		{ href: "/branches", icon: "building", label: "Branches", module: "Branch" },
		{ href: "/financial-years", icon: "clock", label: "Financial Year", module: "Financial year" },
		{ href: "/discounts", icon: "wallet", label: "Discount Approvals", module: "Discount" },
		{ href: "/staff", icon: "user", label: "Staff", module: "Staff" },
		{ href: "/roles", icon: "shield", label: "Roles & Permissions", module: "Role" },
		{ href: "/activity-log", icon: "clock", label: "Activity Log", module: "Setting" },
		{ href: "/settings", icon: "gear", label: "Settings", module: "Setting" }
	] }
];
