import { View } from "react-native";

import { Icon, type IconName } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import type { ColorName } from "@/common/theme/tokens";

interface Props {
	name: IconName;
	color?: ColorName;
	tint?: boolean;
	size?: number;
	round?: boolean;
}

export function IconTile({ name, color, tint, size = 40, round }: Props) {
	const { colors } = useTheme();
	const fg = color ? colors[color] : colors.primary;
	const bg = color && tint ? colors[color] + "24" : colors.accentSoft;
	return (
		<View style={{ width: size, height: size, borderRadius: round ? size / 2 : 12, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
			<Icon name={name} size={size > 36 ? 20 : 16} color={fg} />
		</View>
	);
}
