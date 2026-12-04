import { View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Sheet } from "@/common/components/ui/Sheet";
import { useCustomers, useGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt } from "@/common/utils/format";
import { altLabel, type AlterationGroup } from "../utils/alterationGroups";

interface Props {
	mode: "edit" | "delete" | "start";
	group: AlterationGroup | null;
	onPick: (index: number) => void;
	onClose: () => void;
}

// When a garment has several alterations, which one to edit, delete or start work on: the same step the website has. Only an alteration that
// is not finished can be edited, and only a pending one can be deleted.
export function AlterationPickSheet({ mode, group, onPick, onClose }: Props) {
	const { colors } = useTheme();
	const garments = useGarments();
	const customers = useCustomers();
	const edit = mode === "edit";
	const start = mode === "start";
	const g = group ? garments.find((x) => x.id === group.it.gid) : undefined;
	const c = group ? customers.find((x) => x.id === group.b.cust) : undefined;

	return (
		<Sheet visible={!!group} title={edit ? "Edit alterations" : start ? "Start work" : "Delete alterations"} onClose={onClose} footer={<Button label="Close" variant="ghost" block onPress={onClose} />}>
			{group ? (
				<>
					<View>
						<AppText weight="bold">{group.b.id} - {c?.name}</AppText>
						<AppText size="sm" color="muted">{g?.name} {g?.bc}</AppText>
					</View>
					<AppText>
						{group.list.length === 1 ? "This list has 1 alteration. " : `This list has ${group.list.length} alterations. `}
						{edit ? "Choose the one to edit." : start ? "Choose the one to start. Only that one is started." : "Only pending alterations can be deleted. Each one is deleted separately."}
					</AppText>
					{group.list.map((a, i) => {
						const ok = edit ? a.status !== "completed" : a.status === "pending";
						return (
							<View key={i} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, gap: 4 }}>
								<AppText size="sm" weight="bold" color="muted">Alteration {group.at[i] + 1}</AppText>
								<AppText weight="semibold">{altLabel(a)}</AppText>
								{a.desc ? <AppText size="sm" color="muted">{a.desc}</AppText> : null}
								<AppText size="sm" color="muted">Tailor: {a.tailor || "-"} · Expected: {dfmt(a.due)}</AppText>
								<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
									<Badge status={a.status} />
									{ok ? <Button label={edit ? "Edit" : start ? "Start work" : "Delete"} size="sm" variant={edit || start ? "ghost" : "danger"} onPress={() => onPick(group.at[i])} /> : <AppText size="sm" color="muted">{edit ? "Completed, cannot be edited" : start ? "Work has already started" : "Cannot be deleted once work has started"}</AppText>}
								</View>
							</View>
						);
					})}
				</>
			) : null}
		</Sheet>
	);
}
