import { View } from "react-native";

import { GradientFill } from "./Gradient";
import { Icon, type IconName } from "./Icon";
import { soft } from "@/common/theme/tones";
import { useTheme } from "@/common/theme/ThemeProvider";
import type { ColorName } from "@/common/theme/tokens";

interface Props {
	name: IconName;
	color?: ColorName;
	tint?: boolean;
	size?: number;
	round?: boolean;
}

export function IconTile({ name, color, tint, size = 36, round }: Props) {
	const { colors, dark } = useTheme();
	const fg = color ? colors[color] : colors.primary;
	const bg = color && tint ? colors[color] + "24" : colors.accentSoft;
	return (
		<View style={{ width: size, height: size, borderRadius: round ? size / 2 : 10, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
			<GradientFill colors={soft(bg, dark)} radius={round ? size / 2 : 10} />
			<Icon name={name} size={size > 36 ? 18 : 15} color={fg} />
		</View>
	);
}
