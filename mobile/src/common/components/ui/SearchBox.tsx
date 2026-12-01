import { TextInput, View } from "react-native";

import { Icon } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { radius, sizes, spacing } from "@/common/theme/tokens";

interface Props {
	value: string;
	onChangeText: (v: string) => void;
	placeholder: string;
	flat?: boolean;
}

export function SearchBox({ value, onChangeText, placeholder, flat }: Props) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: "row", alignItems: "center", gap: spacing.s2, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: spacing.s3, minHeight: sizes.control, marginBottom: flat ? 0 : spacing.s3, flex: flat ? 1 : undefined, ...shadow("sm") }}>
			<Icon name="search" size={16} color={colors.muted} />
			<TextInput
				value={value}
				onChangeText={onChangeText}
				placeholder={placeholder}
				placeholderTextColor={colors.muted}
				style={{ flex: 1, minWidth: 0, height: sizes.control - 2, color: colors.text, fontSize: 14 }}
				autoCorrect={false}
				returnKeyType="search"
				clearButtonMode="while-editing"
			/>
		</View>
	);
}
