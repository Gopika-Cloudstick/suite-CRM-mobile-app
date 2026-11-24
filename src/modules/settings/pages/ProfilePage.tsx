import { View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Avatar } from "@/common/components/ui/Avatar";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { SwitchRow } from "@/common/components/ui/Fields";
import { KvList } from "@/common/components/ui/Kv";
import { useBranch, useUser } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { useAppDispatch } from "@/store/hooks";
import { setTheme, signOut } from "../store/settingsSlice";

export default function ProfilePage() {
	const { dark } = useTheme();
	const dispatch = useAppDispatch();
	const user = useUser();
	const branch = useBranch();
	return (
		<Screen title="Profile">
			<Card>
				<View style={{ alignItems: "center", gap: 4 }}>
					<Avatar name={user} size={72} />
					<AppText size="lg" weight="bold" style={{ marginTop: 8 }}>{user}</AppText>
					<AppText size="sm" color="muted">Branch manager · {branch.name}</AppText>
				</View>
			</Card>
			<Card title="Account"><KvList rows={[["Email", "karan@urbanclub.in"], ["Phone", "9845000112"], ["Role", "Branch manager"]]} /></Card>
			<Card title="Appearance"><SwitchRow label="Dark mode" value={dark} onChange={(v) => dispatch(setTheme(v ? "dark" : "light"))} /></Card>
			<View style={{ marginTop: 12 }}><Button label="Sign out" icon="logout" variant="danger" block onPress={() => dispatch(signOut())} /></View>
		</Screen>
	);
}
