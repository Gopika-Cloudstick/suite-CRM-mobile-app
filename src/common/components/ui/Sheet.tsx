import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ReactNode } from "react";

import { AppText } from "./AppText";
import { Icon } from "./Icon";
import { Toast } from "./Toast";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes, spacing } from "@/common/theme/tokens";

interface Props {
	visible: boolean;
	title: string;
	onClose: () => void;
	children: ReactNode;
}

export function Sheet({ visible, title, onClose, children }: Props) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	return (
		<Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
			<KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "flex-end" }}>
				<Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.scrim }} />
				<View style={{ maxHeight: "88%", backgroundColor: colors.surface, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingBottom: Math.max(insets.bottom, 18) }}>
					<View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginTop: 10, marginBottom: 4 }} />
					<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingLeft: spacing.screenX, paddingRight: 4 }}>
						<AppText size="lg" weight="bold" style={{ flex: 1 }} numberOfLines={1}>{title}</AppText>
						<Pressable onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" style={{ width: sizes.control, height: sizes.control, alignItems: "center", justifyContent: "center" }}>
							<Icon name="x" color={colors.text} />
						</Pressable>
					</View>
					<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: spacing.screenX, paddingBottom: spacing.s3, gap: spacing.s3 }}>
						{children}
					</ScrollView>
				</View>
				<Toast />
			</KeyboardAvoidingView>
		</Modal>
	);
}
