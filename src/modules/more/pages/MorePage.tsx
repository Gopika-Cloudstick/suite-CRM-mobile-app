import { useState } from "react";
import { Pressable, View } from "react-native";
import { router, type Href } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { SwitchRow } from "@/common/components/ui/Fields";
import type { IconName } from "@/common/components/ui/Icon";
import { IconTile } from "@/common/components/ui/IconTile";
import { Section } from "@/common/components/ui/Section";
import { useBranch, useUser } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius } from "@/common/theme/tokens";
import { shadow } from "@/common/theme/shadows";
import { useAppDispatch } from "@/store/hooks";
import { setTheme, signOut } from "@/modules/settings/store/settingsSlice";
import { BranchSheet } from "@/modules/dashboard/components/BranchSheet";

type Item = [href: Href, icon: IconName, label: string, desc: string];

const GROUPS: [string, Item[]][] = [
	["Operations", [["/enquiries", "inbox", "Enquiries", "Walk-ins and calls to follow up"], ["/alterations", "scissors", "Alterations", "Fittings and tailoring jobs"], ["/reminders", "bell", "Reminders", "Pickups, returns and dues"], ["/inventory", "box", "Inventory", "Garments and their status"], ["/transfers", "truck", "Stock Transfers", "Move stock between branches"]]],
	["Finance", [["/invoices", "receipt", "Invoices", "Bills and payments"], ["/sales", "bag", "Sales", "Product sales at the counter"], ["/expenses", "wallet", "Expenses", "Shop spending and vouchers"], ["/accounts", "bank", "Accounts", "Cash, bank and balances"]]],
	["Insights", [["/reports", "chart", "Reports", "Billing, stock and customers"]]],
	["Administration", [["/branches", "building", "Branches", "Your shops and their managers"], ["/financial-years", "clock", "Financial Year", "Open and close the year"], ["/discounts", "wallet", "Discount Approvals", "Approve discount requests"], ["/staff", "user", "Staff", "People and their roles"], ["/roles", "shield", "Roles & Permissions", "Who can see and do what"], ["/settings", "gear", "Settings", "Tax, deposit and late fees"]]]
];

export default function MorePage() {
	const { colors, dark } = useTheme();
	const dispatch = useAppDispatch();
	const user = useUser();
	const branch = useBranch();
	const [sheet, setSheet] = useState(false);

	return (
		<>
			<Screen title="More" root>
				<View style={[{ backgroundColor: colors.primary, borderRadius: radius.hero, padding: 20, gap: 16, marginBottom: 16 }, shadow("md")]}>
					<View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
						<View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.onPrimary + "29", alignItems: "center", justifyContent: "center" }}>
							<AppText size="xl" weight="heavy" style={{ color: colors.onPrimary }}>{user.split(" ").map((w) => w[0]).slice(0, 2).join("")}</AppText>
						</View>
						<View>
							<AppText size="xl" weight="bold" style={{ color: colors.onPrimary }}>{user}</AppText>
							<AppText size="md" style={{ color: colors.onPrimary, opacity: 0.8 }}>Branch manager</AppText>
						</View>
					</View>
					<View style={{ flexDirection: "row", gap: 8 }}>
						<Pressable accessibilityRole="button" onPress={() => setSheet(true)} style={{ flex: 1, minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.onPrimary + "47", alignItems: "center", justifyContent: "center" }}>
							<AppText weight="semibold" style={{ color: colors.onPrimary }}>{branch.name} ▾</AppText>
						</Pressable>
						<Pressable accessibilityRole="button" onPress={() => router.push("/profile")} style={{ flex: 1, minHeight: 44, borderRadius: radius.md, backgroundColor: colors.onPrimary, alignItems: "center", justifyContent: "center" }}>
							<AppText weight="semibold" style={{ color: colors.primary }}>View profile</AppText>
						</Pressable>
					</View>
				</View>
				{GROUPS.map(([g, items]) => (
					<View key={g}>
						<Section title={g} />
						<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
							{items.map(([href, icon, label, desc]) => (
								<Pressable key={label} accessibilityRole="button" onPress={() => router.push(href)} style={[{ width: "48%", flexGrow: 1, minHeight: 112, padding: 14, justifyContent: "space-between", gap: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg }, shadow("sm")]}>
									<IconTile name={icon} />
									<View>
										<AppText weight="bold">{label}</AppText>
										<AppText size="xs" color="muted">{desc}</AppText>
									</View>
								</Pressable>
							))}
						</View>
					</View>
				))}
				<Section title="App" />
				<Card style={{ marginTop: 0 }}><SwitchRow label="Dark theme" value={dark} onChange={(v) => dispatch(setTheme(v ? "dark" : "light"))} /></Card>
				<View style={{ marginTop: 16 }}><Button label="Sign out" icon="logout" variant="danger" block onPress={() => dispatch(signOut())} /></View>
			</Screen>
			<BranchSheet visible={sheet} onClose={() => setSheet(false)} />
		</>
	);
}

