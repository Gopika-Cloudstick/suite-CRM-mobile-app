import { View } from "react-native";

import { AppText } from "./AppText";

export function Empty({ text, title }: { text: string; title?: string }) {
	return (
		<View style={{ alignItems: "center", paddingVertical: 32, gap: 4 }}>
			{title ? <AppText size="lg" weight="bold">{title}</AppText> : null}
			<AppText color="muted" align="center">{text}</AppText>
		</View>
	);
}
