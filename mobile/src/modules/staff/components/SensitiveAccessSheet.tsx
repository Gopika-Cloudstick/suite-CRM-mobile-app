import { View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Sheet } from "@/common/components/ui/Sheet";
import { useTheme } from "@/common/theme/ThemeProvider";
import { useAppSelector } from "@/store/hooks";
import { SENSITIVE_ROWS } from "../utils/permissionList";

interface Props {
	visible: boolean;
	onClose: () => void;
}

// Which roles hold each sensitive permission: the ones that move money, reopen closed records or change who may do what.
export function SensitiveAccessSheet({ visible, onClose }: Props) {
	const { colors } = useTheme();
	const { roles, perms, special, extra, extraCatalog, staff } = useAppSelector((s) => s.staff);
	const holds = (roleId: string, row: ReturnType<typeof SENSITIVE_ROWS>[number]) => (row.kind === "view" || row.kind === "change" ? !!perms[roleId]?.[row.module]?.[row.kind] : row.kind === "server" ? !!extra[roleId]?.[row.server ?? ""] : !!special[roleId]?.[row.kind]);
	const users = (name: string) => staff.filter((s) => s.role === name).length;

	return (
		<Sheet visible={visible} title="Who holds the sensitive permissions" onClose={onClose} footer={<Button label="Close" variant="ghost" block onPress={onClose} />}>
			<AppText color="muted">These permissions move money, reopen closed records or change who may do what. Everyone with the role can do it.</AppText>
			{SENSITIVE_ROWS(extraCatalog).map((row, i, all) => {
				const mine = roles.filter((r) => holds(r.id, row));
				return (
					<View key={row.id} style={{ paddingVertical: 12, gap: 6, borderBottomWidth: i === all.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
						<AppText weight="bold">{row.name}</AppText>
						<AppText size="sm" color="muted">{row.description}</AppText>
						<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
							{mine.length ? mine.map((r) => <Pill key={r.id} label={`${r.name} · ${users(r.name)} ${users(r.name) === 1 ? "user" : "users"}`} color="warning" />) : <AppText size="sm" color="muted">No role has it.</AppText>}
						</View>
					</View>
				);
			})}
		</Sheet>
	);
}
