import { useState } from "react";
import { Pressable, View } from "react-native";

import { AppText } from "./AppText";
import { Button } from "./Button";
import { FieldShell, TextField } from "./Fields";
import { Icon } from "./Icon";
import { ConfirmSheet } from "./ReasonSheet";
import { Sheet } from "./Sheet";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes, spacing } from "@/common/theme/tokens";
import { toast } from "@/common/utils/toast";
import { saveSettings } from "@/modules/settings/store/settingsSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

interface Props {
	value: string;
	onChange: (v: string) => void;
	label?: string;
	req?: boolean;
	error?: string;
}

// The bank picker used wherever a card, UPI or transfer payment names its bank. Besides choosing a bank it lets the person
// add a new one, and remove (X icon) one that was added before. The list is kept with the settings, so it survives a restart.
export function BankField({ value, onChange, label = "Bank", req, error }: Props) {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const banks = useAppSelector((s) => s.settings.banks);
	const [open, setOpen] = useState(false);
	const [name, setName] = useState("");

	const add = () => {
		const n = name.trim().replace(/\s+/g, " ");
		if (!n) return toast("Enter the bank name");
		if (banks.some((b) => b.toLowerCase() === n.toLowerCase())) return toast(n + " is already in the list");
		dispatch(saveSettings({ banks: [...banks, n] }));
		onChange(n);
		setName("");
		setOpen(false);
		toast(n + " added");
	};

	// Removing asks through the app's own ConfirmSheet (not the native Alert), then confirms with the app toast.
	const [removing, setRemoving] = useState("");
	const remove = () => {
		const b = removing;
		setRemoving("");
		if (!b) return;
		dispatch(saveSettings({ banks: banks.filter((x) => x !== b) }));
		if (value === b) onChange("");
		toast(b + " removed");
	};

	return (
		<FieldShell label={label} req={req} error={error}>
			<Pressable
				accessibilityRole="button"
				accessibilityLabel={label}
				onPress={() => setOpen(true)}
				style={{ minHeight: sizes.control, flexDirection: "row", alignItems: "center", gap: spacing.s2, borderWidth: 1, borderColor: error ? colors.danger : colors.border, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: spacing.s3 }}
			>
				<AppText color={value ? "text" : "muted"} numberOfLines={1} style={{ flex: 1 }}>{value || "Select bank"}</AppText>
				<Icon name="down" size={16} color={colors.muted} />
			</Pressable>
			<Sheet visible={open} title={label} onClose={() => setOpen(false)}>
				<View style={{ gap: spacing.s2 }}>
					<TextField label="Add a new bank" placeholder="Bank name" value={name} onChange={setName} onSubmit={add} />
					<Button label="Add bank" icon="plus" variant="tonal" block onPress={add} />
				</View>
				{banks.length === 0 ? <AppText size="sm" color="muted">No banks yet. Add one above.</AppText> : null}
				{banks.map((b) => {
					const on = b === value;
					return (
						<View key={b} style={{ flexDirection: "row", alignItems: "center", gap: spacing.s2 }}>
							<Pressable
								accessibilityRole="button"
								accessibilityState={{ selected: on }}
								onPress={() => { onChange(b); setOpen(false); }}
								style={{ flex: 1, minHeight: 52, flexDirection: "row", alignItems: "center", gap: spacing.s3, paddingHorizontal: spacing.s3, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.accentSoft : "transparent", borderRadius: radius.md }}
							>
								<AppText weight={on ? "bold" : "regular"} style={{ flex: 1 }}>{b}</AppText>
								{on ? <Icon name="check" size={16} color={colors.primary} /> : null}
							</Pressable>
							<Pressable
								accessibilityRole="button"
								accessibilityLabel={"Remove " + b}
								hitSlop={8}
								onPress={() => setRemoving(b)}
								style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}
							>
								<Icon name="x" size={18} color={colors.danger} />
							</Pressable>
						</View>
					);
				})}
			</Sheet>
			<ConfirmSheet visible={!!removing} title="Remove bank" text={`Remove ${removing} from the list? Payments already recorded with it are not changed.`} label="Remove" onClose={() => setRemoving("")} onConfirm={remove} />
		</FieldShell>
	);
}
