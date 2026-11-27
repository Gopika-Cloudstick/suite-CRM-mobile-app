import { Text, type TextProps, type TextStyle } from "react-native";

import { useTheme } from "@/common/theme/ThemeProvider";
import { fontSize, fontWeight } from "@/common/theme/tokens";
import type { ColorName } from "@/common/theme/tokens";

interface Props extends TextProps {
	size?: keyof typeof fontSize;
	weight?: keyof typeof fontWeight;
	color?: ColorName;
	mono?: boolean;
	align?: TextStyle["textAlign"];
}

export function AppText({ size = "base", weight = "regular", color = "text", mono, align, style, ...rest }: Props) {
	const { colors } = useTheme();
	return (
		<Text
			{...rest}
			style={[{ fontSize: fontSize[size], fontWeight: fontWeight[weight], color: colors[color], textAlign: align }, mono && { fontVariant: ["tabular-nums"] }, style]}
		/>
	);
}
