import type { Href } from "expo-router";

import type { IconName } from "@/common/components/ui/Icon";

export interface MenuItem {
	href: Href;
	icon: IconName;
	label: string;
}

export interface MenuGroup {
	title: string;
	items: MenuItem[];
}

export const MENU: MenuGroup[] = [
	{ title: "Operations", items: [
		{ href: "/enquiries", icon: "inbox", label: "Enquiries" },
		{ href: "/alterations", icon: "scissors", label: "Alterations" },
		{ href: "/reminders", icon: "bell", label: "Reminders" },
		{ href: "/inventory", icon: "box", label: "Inventory" },
		{ href: "/transfers", icon: "truck", label: "Stock Transfers" }
	] },
	{ title: "Finance", items: [
		{ href: "/invoices", icon: "receipt", label: "Invoices" },
		{ href: "/sales", icon: "bag", label: "Sales" },
		{ href: "/expenses", icon: "wallet", label: "Expenses" },
		{ href: "/accounts", icon: "bank", label: "Accounts" },
		{ href: "/reports", icon: "chart", label: "Reports" }
	] },
	{ title: "Administration", items: [
		{ href: "/branches", icon: "building", label: "Branches" },
		{ href: "/financial-years", icon: "clock", label: "Financial Year" },
		{ href: "/discounts", icon: "wallet", label: "Discount Approvals" },
		{ href: "/staff", icon: "user", label: "Staff" },
		{ href: "/roles", icon: "shield", label: "Roles & Permissions" },
		{ href: "/settings", icon: "gear", label: "Settings" }
	] }
];
