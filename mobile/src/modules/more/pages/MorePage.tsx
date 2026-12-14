import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { GradientFill } from "@/common/components/ui/Gradient";
import { Icon } from "@/common/components/ui/Icon";
import { useBranch, useCan, useScope, useUser } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { radius } from "@/common/theme/tokens";
import { initials } from "@/common/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setTheme } from "@/modules/settings/store/settingsSlice";
import { logoutFromServer } from "@/common/api/auth";
import { BranchSheet } from "@/modules/dashboard/components/BranchSheet";
import { ChangePasswordSheet } from "@/modules/settings/components/ChangePasswordSheet";
import { MenuGroupCard } from "../components/MenuRows";
import { ThemeToggle } from "../components/ThemeToggle";
import { MENU, menuItemAllowed } from "../utils/menu";

export default function MorePage() {
	const { colors, gradients, dark } = useTheme();
	const dispatch = useAppDispatch();
	const user = useUser();
	const branch = useBranch();
	const scope = useScope();
	const can = useCan();
	// Each person sees only the sections their role may view, like the website's sidebar.
	const groups = MENU.map((g) => ({ ...g, items: g.items.filter((i) => menuItemAllowed(i, can)) })).filter((g) => g.items.length);
	const [sheet, setSheet] = useState(false);
	const [passwordOpen, setPasswordOpen] = useState(false);
	const me = useAppSelector((s) => s.staff.staff.find((x) => x.id === s.settings.userId));

	const roleName = me?.role || "";
	const where = scope.all ? "All branches" : branch.name;
	const row = (icon: "pin" | "shield", label: string, value: string | undefined, action: string | null, onPress?: () => void, last?: boolean) => (
		<Pressable key={label} accessibilityRole={onPress ? "button" : "text"} accessibilityLabel={label} disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, height: 64, paddingHorizontal: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border, backgroundColor: pressed ? colors.surface2 : "transparent" })}>
			<View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" }}><Icon name={icon} size={18} color={colors.primary} /></View>
			<View style={{ flex: 1, minWidth: 0 }}>
				<AppText size="sm" color="muted">{label}</AppText>
				{value ? <AppText weight="semibold" numberOfLines={1}>{value}</AppText> : null}
			</View>
			{action ? <View style={styles.end}><AppText size="sm" weight="semibold" style={{ color: colors.link }}>{action}</AppText></View> : null}
		</Pressable>
	);

	return (
		<>
			<Screen title="More" root>
				{/* Profile header: the signed-in person, the one highlighted block on this page. */}
				<Pressable accessibilityRole="button" accessibilityLabel="View profile" onPress={() => router.push("/profile")} style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: radius.lg, backgroundColor: colors.primary, opacity: pressed ? 0.92 : 1 }, shadow("md")]}>
					<GradientFill colors={gradients.hero} radius={16} />
					<View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" }}>
						<AppText size="xl" weight="bold" style={{ color: colors.white }}>{initials(user).toUpperCase()}</AppText>
					</View>
					<View style={{ flex: 1, minWidth: 0, gap: 2 }}>
						<AppText size="xl" weight="bold" numberOfLines={1} style={{ color: colors.white }}>{user}</AppText>
						<AppText size="sm" numberOfLines={1} style={{ color: colors.white, opacity: 0.8 }}>{[roleName, where].filter(Boolean).join(" · ") || "View profile"}</AppText>
					</View>
					<Icon name="chevron" size={18} color={colors.white} />
				</Pressable>

				{/* Your settings: branch, password, theme. */}
				<View style={[{ marginTop: 14, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: "hidden" }, shadow("sm")]}>
					{row("pin", "Branch", where, scope.canSwitch ? "Change" : null, scope.canSwitch ? () => setSheet(true) : undefined)}
					{me ? row("shield", "Password", "••••••••", "Change", () => setPasswordOpen(true)) : null}
					<View style={{ flexDirection: "row", alignItems: "center", gap: 12, height: 64, paddingHorizontal: 14 }}>
						<View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" }}><Icon name="gear" size={18} color={colors.primary} /></View>
						<View style={{ flex: 1, minWidth: 0 }}>
							<AppText size="sm" color="muted">Appearance</AppText>
							<AppText weight="semibold" numberOfLines={1}>Dark theme</AppText>
						</View>
						<View style={styles.end}>
							<ThemeToggle label="Dark theme" value={dark} onChange={(v) => { dispatch(setTheme(v ? "dark" : "light")); }} />
						</View>
					</View>
				</View>

				{groups.map((g) => <MenuGroupCard key={g.title} {...g} />)}

				<View style={{ marginTop: 24 }}>
					<Button label="Sign out" icon="logout" variant="danger" block onPress={() => void logoutFromServer()} />
				</View>
			</Screen>
			<BranchSheet visible={sheet} onClose={() => setSheet(false)} />
			{me ? <ChangePasswordSheet visible={passwordOpen} me={me} onClose={() => setPasswordOpen(false)} /> : null}
		</>
	);
}

// The right-hand slot of every settings row. The "Change" links and the dark-theme switch share it, so their right edges
// line up exactly (the switch is 51 wide on iOS and a different size on Android, so it is never sized by hand here).
const styles = StyleSheet.create({
	end: { minWidth: 64, alignItems: "flex-end", justifyContent: "center" }
});
