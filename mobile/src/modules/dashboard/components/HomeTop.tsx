import { useState } from "react";
import { Animated, Pressable, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Segmented } from "@/common/components/ui/Chips";
import { Icon } from "@/common/components/ui/Icon";
import { TODAY } from "@/common/config/appConfig";
import { useBranch, useScope, useUser } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { spacing } from "@/common/theme/tokens";
import { longDate } from "@/common/utils/format";
import { useActiveTabBy } from "@/common/utils/tabState";
import { BranchSheet } from "./BranchSheet";
import { setHomeTopHeight } from "../utils/homeTop";

// Greeting, branch and the Overview / Your work switch. It is drawn once, above the pager, and stays
// put while Overview and Your work slide underneath; it only leaves with the pager when you go on to Bookings.
export function HomeTop({ position }: { position: Animated.AnimatedInterpolation<number> }) {
	const { colors } = useTheme();
	const user = useUser();
	const branch = useBranch();
	const scope = useScope();
	const branchLabel = scope.all ? "All branches" : branch.name;
	const { width } = useWindowDimensions();
	const work = useActiveTabBy((p) => p === 1);
	const [sheet, setSheet] = useState(false);
	const translateX = position.interpolate({ inputRange: [1, 2], outputRange: [0, -width], extrapolate: "clamp" });

	return (
		<>
			<Animated.View
				onLayout={(e) => setHomeTopHeight(e.nativeEvent.layout.height)}
				style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 5, backgroundColor: colors.bg, paddingHorizontal: spacing.screenX, paddingTop: spacing.s4, paddingBottom: spacing.s1, transform: [{ translateX }] }}
			>
				<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
					<View style={{ flex: 1 }}>
						<AppText size="xxl" weight="heavy">Hi {user.split(" ")[0]}</AppText>
						<AppText color="muted">{longDate(TODAY)}</AppText>
					</View>
					<Pressable accessibilityRole={scope.canSwitch ? "button" : "text"} accessibilityLabel={scope.canSwitch ? `Branch ${branchLabel}. Change branch` : `Branch ${branchLabel}`} disabled={!scope.canSwitch} onPress={() => setSheet(true)} style={{ minHeight: 44, justifyContent: "center" }}>
						<View style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: "row", alignItems: "center", gap: 6 }}>
							<Icon name="pin" size={16} color={colors.text} />
							<AppText size="md" weight="semibold">{branchLabel}</AppText>
							{scope.canSwitch ? <Icon name="chevron" size={16} color={colors.text} /> : null}
						</View>
					</Pressable>
				</View>
				<Segmented pill solid value={work ? "work" : "overview"} onChange={(k) => router.navigate(k === "work" ? "/work" : "/")} options={[["overview", "Overview"], ["work", "Your work"]]} />
			</Animated.View>
			<BranchSheet visible={sheet} onClose={() => setSheet(false)} />
		</>
	);
}
