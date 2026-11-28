import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { AppText } from "@/common/components/ui/AppText";
import { useTheme } from "@/common/theme/ThemeProvider";

interface Props {
	pct: number;
	collected: string;
	billed: string;
}

// Arc geometry in a 200 x 112 viewBox: radius 80, stroke 16, so the inner edge is 72 from centre.
const PATH = "M20 104 A80 80 0 0 1 180 104";
const LENGTH = Math.PI * 80;

export function CollectionArc({ pct, collected, billed }: Props) {
	const { colors } = useTheme();
	const filled = (LENGTH * Math.max(0, Math.min(100, pct))) / 100;
	return (
		<View
			accessible
			accessibilityLabel={`Payment collected ${collected} of ${billed} billed, ${pct} percent`}
			style={{ width: "100%", aspectRatio: 200 / 112, alignSelf: "center", marginVertical: 8 }}
		>
			<Svg viewBox="0 0 200 112" width="100%" height="100%">
				<Path d={PATH} fill="none" stroke={colors.tabIdle} strokeWidth={16} strokeLinecap="round" />
				{pct > 0 && <Path d={PATH} fill="none" stroke={colors.primary} strokeWidth={16} strokeLinecap="round" strokeDasharray={`${filled.toFixed(1)} ${LENGTH.toFixed(1)}`} />}
			</Svg>
			{/* Text sits inside the arc's inner edge (72% of the width), bottom-aligned to the arc baseline. */}
			<View pointerEvents="none" style={{ position: "absolute", left: "16%", right: "16%", bottom: "8%", alignItems: "center" }}>
				<AppText size="hero" weight="heavy" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ width: "100%" }}>{collected}</AppText>
				<AppText size="sm" color="muted" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ width: "100%", marginTop: 2 }}>collected of {billed} billed</AppText>
			</View>
		</View>
	);
}
