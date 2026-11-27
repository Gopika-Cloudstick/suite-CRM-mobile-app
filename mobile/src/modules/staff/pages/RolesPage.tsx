import { useState } from "react";
import { Switch, View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Card } from "@/common/components/ui/Card";
import { ChipRow } from "@/common/components/ui/Chips";
import { SwitchRow } from "@/common/components/ui/Fields";
import { useTheme } from "@/common/theme/ThemeProvider";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { PERMISSION_MODULES } from "../demo/demo-staff";
import { togglePerm, toggleRole } from "../store/staffSlice";

// Fixed width for each switch column, so the "View" / "Change" headings sit exactly over their switches.
const PERM_COL = 64;

export default function RolesPage() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const { roles, perms } = useAppSelector((s) => s.staff);
	const [rid, setRid] = useState("ro1");
	const role = roles.find((r) => r.id === rid)!;
	const sw = (on: boolean, onChange: () => void, label: string) => (
		<Switch value={on} onValueChange={onChange} accessibilityLabel={label} trackColor={{ false: colors.border, true: colors.success }} thumbColor={colors.white} />
	);

	return (
		<Screen title="Roles & Permissions">
			<AppText size="sm" color="muted" style={{ marginBottom: 12 }}>Choose what each role can see and do. A change is saved the moment you make it.</AppText>
			<ChipRow value={rid} onChange={setRid} options={roles.map((r) => [r.id, r.name])} />
			<Card><SwitchRow label={`${role.active ? "Active" : "Inactive"} role`} value={role.active} onChange={() => dispatch(toggleRole(role.id))} /></Card>
			<Card title="Permissions">
				<View style={{ flexDirection: "row", alignItems: "center", paddingBottom: 6 }}>
					<AppText size="sm" color="muted" style={{ flex: 1 }}>Module</AppText>
					<AppText size="sm" color="muted" align="center" style={{ width: PERM_COL }}>View</AppText>
					<AppText size="sm" color="muted" align="center" style={{ width: PERM_COL }}>Change</AppText>
				</View>
				{PERMISSION_MODULES.map((m) => (
					<View key={m} style={{ flexDirection: "row", alignItems: "center", minHeight: 48, borderTopWidth: 1, borderTopColor: colors.border }}>
						<AppText size="md" weight="semibold" style={{ flex: 1 }}>{m}</AppText>
						<View style={{ width: PERM_COL, alignItems: "center" }}>{sw(perms[rid][m].view, () => dispatch(togglePerm({ role: rid, module: m, key: "view" })), "View " + m)}</View>
						<View style={{ width: PERM_COL, alignItems: "center" }}>{sw(perms[rid][m].change, () => dispatch(togglePerm({ role: rid, module: m, key: "change" })), "Change " + m)}</View>
					</View>
				))}
			</Card>
		</Screen>
	);
}
