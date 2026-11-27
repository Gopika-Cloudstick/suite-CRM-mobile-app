import { Pressable } from "react-native";

import { Icon, type IconName } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { sizes } from "@/common/theme/tokens";

interface Props {
	icon: IconName;
	label: string;
	onPress: () => void;
}

// An icon action on the dark screen header: no box, light icon, full 44pt touch area. Its right edge sits
// on the same line as the header's other icons (the bell), so every screen's header lines up.
export function HeaderAction({ icon, label, onPress }: Props) {
	const { colors } = useTheme();
	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityLabel={label}
			hitSlop={4}
			style={({ pressed }) => ({ width: sizes.control, height: sizes.control, marginRight: -8, alignItems: "center", justifyContent: "center", borderRadius: sizes.control / 2, backgroundColor: pressed ? "rgba(255,255,255,0.12)" : "transparent" })}
		>
			<Icon name={icon} color={colors.onHeader} />
		</Pressable>
	);
}
