import { View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { useAppSelector } from "@/store/hooks";

// "Hi, [Staff Name]" for whoever is signed in. Shared by every dashboard (admin and role) so all staff accounts get it.
export default function Greeting({ subtitle }: { subtitle?: string }) {
	const name = useAppSelector((s) => (s.staff.staff.find((x) => x.id === s.settings.userId)?.name || s.settings.user || "").trim());
	return (
		<View style={{ marginBottom: 12 }}>
			<AppText size="xl" weight="heavy" numberOfLines={1}>{name ? "Hi, " + name : "Hi there"}</AppText>
			{subtitle ? <AppText size="sm" color="muted" style={{ marginTop: 2 }}>{subtitle}</AppText> : null}
		</View>
	);
}
