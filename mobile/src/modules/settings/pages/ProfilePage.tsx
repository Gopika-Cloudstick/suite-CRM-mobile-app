import { useState } from "react";
import { View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Avatar } from "@/common/components/ui/Avatar";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { SwitchRow } from "@/common/components/ui/Fields";
import { KvList } from "@/common/components/ui/Kv";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt } from "@/common/utils/format";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { ChangePasswordSheet } from "../components/ChangePasswordSheet";
import { EditProfileSheet } from "../components/EditProfileSheet";
import { setTheme } from "../store/settingsSlice";
import { logoutFromServer } from "@/common/api/auth";

export default function ProfilePage() {
	const { dark } = useTheme();
	const dispatch = useAppDispatch();
	const me = useAppSelector((s) => s.staff.staff.find((x) => x.id === s.settings.userId));
	const branch = useAppSelector((s) => s.branches.branches.find((b) => b.id === me?.branch));
	const [sheet, setSheet] = useState<"" | "edit" | "password">("");
	const close = () => setSheet("");

	if (!me) return <Screen title="Profile"><Empty text="Profile not found" /></Screen>;
	return (
		<>
			<Screen title="Profile">
				<Card>
					<View style={{ alignItems: "center", gap: 4 }}>
						<Avatar name={me.name} size={72} />
						<AppText size="lg" weight="bold" style={{ marginTop: 8 }}>{me.name}</AppText>
						<AppText size="sm" color="muted">{me.role} · {branch?.name ?? "All branches"}</AppText>
					</View>
				</Card>
				<Card collapsible title="Your details">
					<KvList rows={[["Staff ID", me.code], ["Email (login)", me.email], ["Phone", me.phone || "-"], ["Role", me.role], ["Branch", branch?.name ?? "All"], ["Joined", dfmt(me.joined)]]} />
					<View style={{ marginTop: 12 }}><Button label="Edit details" icon="edit" variant="ghost" block onPress={() => setSheet("edit")} /></View>
				</Card>
				<Card collapsible title="Security">
					<AppText size="sm" color="muted">Change the password you use to sign in.</AppText>
					<View style={{ marginTop: 12 }}><Button label="Change password" icon="shield" variant="ghost" block onPress={() => setSheet("password")} /></View>
				</Card>
				<Card title="Appearance"><SwitchRow label="Dark mode" value={dark} onChange={(v) => dispatch(setTheme(v ? "dark" : "light"))} /></Card>
				<View style={{ marginTop: 12 }}><Button label="Sign out" icon="logout" variant="danger" block onPress={() => void logoutFromServer()} /></View>
			</Screen>
			<EditProfileSheet visible={sheet === "edit"} me={me} onClose={close} />
			<ChangePasswordSheet visible={sheet === "password"} me={me} onClose={close} />
		</>
	);
}
