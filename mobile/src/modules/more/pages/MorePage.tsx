import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { SwitchRow } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { useBranch, useCan, useScope, useUser } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { radius, spacing } from "@/common/theme/tokens";
import { initials } from "@/common/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setTheme } from "@/modules/settings/store/settingsSlice";
import { logoutFromServer } from "@/common/api/auth";
import { BranchSheet } from "@/modules/dashboard/components/BranchSheet";
import { ChangePasswordSheet } from "@/modules/settings/components/ChangePasswordSheet";
import { MenuGroupCard } from "../components/MenuRows";
import { MENU } from "../utils/menu";

export default function MorePage() {
	const { colors, dark } = useTheme();
	const dispatch = useAppDispatch();
	const user = useUser();
	const branch = useBranch();
	const scope = useScope();
	const can = useCan();
	// Each person sees only the sections their role may view, like the website's sidebar.
	const groups = MENU.map((g) => ({ ...g, items: g.items.filter((i) => can(i.module)) })).filter((g) => g.items.length);
	const [sheet, setSheet] = useState(false);
	const [passwordOpen, setPasswordOpen] = useState(false);
	const me = useAppSelector((s) => s.staff.staff.find((x) => x.id === s.settings.userId));

	return (
		<>
			<Screen title="More" root>
				{/* The signed-in user is the one highlighted block on this page. */}
				<Pressable accessibilityRole="button" accessibilityLabel="View profile" onPress={() => router.push("/profile")} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.s3, padding: spacing.s4, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, ...shadow("sm"), opacity: pressed ? 0.9 : 1 })}>
					<View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" }}>
						<AppText weight="bold" style={{ color: colors.primary }}>{initials(user)}</AppText>
					</View>
					<View style={{ flex: 1, minWidth: 0 }}>
						<AppText size="lg" weight="bold" numberOfLines={1}>{user}</AppText>
						<AppText size="sm" color="muted">View profile</AppText>
					</View>
					<Icon name="chevron" size={18} color={colors.muted} />
				</Pressable>
				<Card style={{ marginTop: spacing.s2 }}>
					<Pressable accessibilityRole={scope.canSwitch ? "button" : "text"} accessibilityLabel={scope.canSwitch ? "Change branch" : "Your branch"} disabled={!scope.canSwitch} onPress={() => setSheet(true)} style={{ marginTop: spacing.s3, minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.s2 }}>
						<Icon name="pin" size={18} color={colors.muted} />
						<AppText style={{ flex: 1 }} numberOfLines={1}>{scope.all ? "All branches" : branch.name}</AppText>
						{scope.canSwitch ? <AppText size="sm" weight="semibold" style={{ color: colors.link }}>Change</AppText> : null}
					</Pressable>
					{me ? (
						<Pressable accessibilityRole="button" accessibilityLabel="Change password" onPress={() => setPasswordOpen(true)} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.s2 }}>
							<Icon name="shield" size={18} color={colors.muted} />
							<AppText style={{ flex: 1 }}>Password</AppText>
							<AppText size="sm" weight="semibold" style={{ color: colors.link }}>Change</AppText>
						</Pressable>
					) : null}
				</Card>

				{groups.map((g) => <MenuGroupCard key={g.title} {...g} />)}

				<Card flush style={{ marginTop: spacing.s4, paddingHorizontal: spacing.s4 }}>
					<SwitchRow label="Dark theme" value={dark} onChange={(v) => dispatch(setTheme(v ? "dark" : "light"))} />
				</Card>
				<View style={{ marginTop: spacing.s4 }}>
					<Button label="Sign out" icon="logout" variant="danger" block onPress={() => void logoutFromServer()} />
				</View>
			</Screen>
			<BranchSheet visible={sheet} onClose={() => setSheet(false)} />
			{me ? <ChangePasswordSheet visible={passwordOpen} me={me} onClose={() => setPasswordOpen(false)} /> : null}
		</>
	);
}
