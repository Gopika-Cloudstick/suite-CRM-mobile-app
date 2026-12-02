import { branchActiveOnServer } from "@/common/api/writes";
import { useState } from "react";
import { Pressable, Switch, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { Pill } from "@/common/components/ui/Badge";
import { Empty } from "@/common/components/ui/Empty";
import { IconTile } from "@/common/components/ui/IconTile";
import { ListItem } from "@/common/components/ui/Rows";
import { SearchFilter } from "@/common/components/ui/FindList";
import { StatTiles } from "@/common/components/ui/Pipeline";
import { useCan, useScope } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import { BranchFormSheet } from "../components/BranchFormSheet";
import { isActive } from "../types/branch.types";

export default function BranchesPage() {
	const { colors } = useTheme();
	const can = useCan();
	const all = useAppSelector((s) => s.branches.branches);
	const scope = useScope();
	const [q, setQ] = useState("");
	// A branch user sees only their own branch; a super admin sees them all.
	const query = q.trim().toLowerCase();
	const branches = all.filter((b) => (scope.isBound ? b.id === scope.branchId : true) && (b.name + " " + b.code + " " + b.city).toLowerCase().includes(query));
	const current = scope.branchId;
	const mayChange = can("Branch", "change");
	const [form, setForm] = useState(false);

	const toggle = (id: string, name: string, on: boolean) => {
		if (!on && id === scope.branchId) return toast("You are working in " + name + ", switch to another branch first");
		void branchActiveOnServer(id, on);
	};

	return (
		<>
			<Screen
				title="Branches"
				fab={scope.canSwitch && mayChange ? { label: "Add branch", onPress: () => setForm(true) } : undefined}
				list={{
					data: branches,
					joined: true,
					keyOf: (b) => b.id,
					render: (b) => (
						<ListItem
							leading={<IconTile name="building" size={36} />}
							title={b.name}
							subtitle={`${b.code} · ${b.city || "-"} · ${b.phone}`}
							lines={[b.address || "-", "GST ID " + (b.gst || "-")]}
							right={
								<>
									{current === b.id ? <Pill label="Current" color="success" /> : null}
									{b.test ? <Pill label="Test" color="warning" /> : null}
									{mayChange ? (
											// Its own touch target around the switch: a tap on or beside the switch toggles the branch and never reaches the row (which opens the detail page).
											<Pressable onPress={() => toggle(b.id, b.name, !isActive(b))} hitSlop={10} accessibilityRole="switch" accessibilityState={{ checked: isActive(b) }} accessibilityLabel={"Active: " + b.name} style={{ paddingHorizontal: 4, paddingVertical: 2 }}>
												<View pointerEvents="none"><Switch value={isActive(b)} trackColor={{ false: colors.border, true: colors.primary }} thumbColor={colors.white} /></View>
											</Pressable>
										) : <Pill label={isActive(b) ? "Active" : "Inactive"} color={isActive(b) ? "success" : "statusRetired"} />}
								</>
							}
							onPress={() => router.push({ pathname: "/branch/[id]", params: { id: b.id } })}
						/>
					),
					empty: <Empty text="No branches found" />
				}}
			>
				<View style={{ marginBottom: 12 }}>
					<StatTiles items={[
						{ label: "Branches", value: branches.length, icon: "building", color: "primary" },
						{ label: "Active", value: branches.filter(isActive).length, icon: "check", color: "primary" },
						{ label: "Inactive", value: branches.filter((b) => !isActive(b)).length, icon: "alert", color: "primary" }
					]} />
				</View>
				<SearchFilter value={q} onChange={setQ} placeholder="Name, code or city" />
			</Screen>
			<BranchFormSheet visible={form} onClose={() => setForm(false)} />
		</>
	);
}
