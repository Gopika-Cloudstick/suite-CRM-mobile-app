import Svg, { Path, Text as SvgText } from "react-native-svg";

import { useTheme } from "@/common/theme/ThemeProvider";

interface Props {
	pct: number;
	collected: string;
	billed: string;
}

export function CollectionArc({ pct, collected, billed }: Props) {
	const { colors } = useTheme();
	const d = "M20 100 A80 80 0 0 1 180 100";
	return (
		<Svg viewBox="0 0 200 122" width="100%" height={170} accessibilityLabel={`Payment collected ${pct} percent of total billing`}>
			<Path d={d} fill="none" stroke={colors.tabIdle} strokeWidth={16} strokeLinecap="round" />
			<Path d={d} fill="none" stroke={colors.primary} strokeWidth={16} strokeLinecap="round" strokeDasharray={`${((251.3 * pct) / 100).toFixed(1)} 252`} />
			<SvgText x="100" y="86" textAnchor="middle" fontSize="27" fontWeight="800" fill={colors.text}>{collected}</SvgText>
			<SvgText x="100" y="106" textAnchor="middle" fontSize="9.5" fill={colors.muted}>collected of {billed} billed</SvgText>
		</Svg>
	);
}
