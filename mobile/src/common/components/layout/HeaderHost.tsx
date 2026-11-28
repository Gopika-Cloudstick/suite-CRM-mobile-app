import { PixelRatio, Pressable, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import Svg, { Path } from "react-native-svg";

import { AppText } from "@/common/components/ui/AppText";
import { Icon } from "@/common/components/ui/Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes, spacing } from "@/common/theme/tokens";
import { useHeaderStore } from "@/common/utils/header";

// The two corners where the page meets the header: the same curve as the white panel on the sign-in screen.
// They are drawn over the top of the page, so the header keeps its height and nothing below it moves.
const R = radius.hero;
// One shape across the full width, in whole pixels of the real screen, instead of two separate pieces of a fractional
// size, which were scaled and blurred on the edge and made the curve look stepped. It starts a little inside the header
// and runs a little past both sides, so no seam or light line shows at its edges.
const BLEED = 2;
function Curve({ color }: { color: string }) {
	const { width } = useWindowDimensions();
	const w = PixelRatio.roundToNearestPixel(width);
	const h = R + BLEED;
	// The header colour outside each quarter circle (centres at (R, BLEED + R) and (w - R, BLEED + R)).
	const left = `M${-BLEED} 0 H${R} V${BLEED} A${R} ${R} 0 0 0 0 ${BLEED + R} H${-BLEED} Z`;
	const right = `M${w + BLEED} 0 H${w - R} V${BLEED} A${R} ${R} 0 0 1 ${w} ${BLEED + R} H${w + BLEED} Z`;
	return (
		<View pointerEvents="none" style={{ position: "absolute", left: 0, bottom: -R, width: w, height: h }}>
			<Svg width={w} height={h} style={{ overflow: "visible" }}>
				<Path d={left} fill={color} />
				<Path d={right} fill={color} />
			</Svg>
		</View>
	);
}

export function HeaderHost() {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const header = useHeaderStore();
	if (!header) return null;
	const { title, root, right, route } = header;

	return (
		<View style={{ paddingTop: insets.top, backgroundColor: colors.header, zIndex: 20 }}>
			<View style={{ flexDirection: "row", alignItems: "center", gap: spacing.s2, paddingHorizontal: spacing.screenX, minHeight: sizes.header }}>
				{root && route !== "more" ? (
					<Pressable onPress={() => router.navigate("/more")} accessibilityRole="button" accessibilityLabel="Open menu" style={{ width: sizes.control, height: sizes.control, marginLeft: -12, alignItems: "center", justifyContent: "center" }}>
						<Icon name="menu" color={colors.onHeader} />
					</Pressable>
				) : (
					// Every screen that is not one of the main tabs has a back button; so does More, which returns to the screen it was opened from.
					<Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityRole="button" accessibilityLabel="Back" style={{ width: sizes.control, height: sizes.control, marginLeft: -12, alignItems: "center", justifyContent: "center" }}>
						<Icon name="back" color={colors.onHeader} />
					</Pressable>
				)}
				<AppText size="xl" weight="bold" numberOfLines={1} style={{ flex: 1, color: colors.onHeader }}>{title}</AppText>
				{right}
				{root ? (
					<Pressable onPress={() => router.push("/reminders")} accessibilityRole="button" accessibilityLabel="Reminders" style={{ width: sizes.control, height: sizes.control, marginRight: -8, alignItems: "center", justifyContent: "center" }}>
						<Icon name="bell" color={colors.onHeader} />
						<View style={{ position: "absolute", top: 9, right: 10, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.header }} />
					</Pressable>
				) : null}
			</View>
			<Curve color={colors.header} />
		</View>
	);
}
