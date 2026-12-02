import { staffActiveOnServer } from "@/common/api/writes";
import { useMemo, useState } from "react";
import { Pressable, Switch, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { FindRow, SearchFilter } from "@/common/components/ui/FindList";
import { StatTiles } from "@/common/components/ui/Pipeline";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { Icon } from "@/common/components/ui/Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { Empty } from "@/common/components/ui/Empty";
import { SelectField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { useCan, useInScope, useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { spacing } from "@/common/theme/tokens";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import { CredentialsSheet, type Credentials } from "../components/CredentialsSheet";
import { ResetPasswordSheet } from "../components/ResetPasswordSheet";
import { StaffFormSheet } from "../components/StaffFormSheet";
import type { Staff } from "../types/staff.types";
import { STAFF_TYPES, staffTypeOf } from "../utils/staffTypes";

interface Filters {
	branch: string;
	type: string;
}
const noFilters: Filters = { branch: "", type: "" };

export default function StaffPage() {
	const { colors } = useTheme();
	const can = useCan();
	const scope = useScope();
	const allStaff = useAppSelector((s) => s.staff.staff);
	const myId = useAppSelector((s) => s.settings.userId);
	const inBranch = useInScope();
	const staff = allStaff.filter((s) => inBranch(s.branch));
	const branches = useAppSelector((s) => s.branches.branches);
	const [q, setQ] = useState("");
	const [filters, setFilters] = useState<Filters>(noFilters);
	const [filterSheet, setFilterSheet] = useState(false);
	const [form, setForm] = useState<"" | "add" | "edit">("");
	const [picked, setPicked] = useState<Staff | null>(null);
	const [menu, setMenu] = useState<Staff | null>(null);
	const [reset, setReset] = useState<Staff | null>(null);
	const [creds, setCreds] = useState<Credentials | null>(null);
	const change = can("Staff", "change");
	const branchName = (id: string) => branches.find((b) => b.id === id)?.name ?? "All";

	const rows = useMemo(() => {
		const text = q.trim().toLowerCase();
		return staff.filter((s) => {
			if (filters.branch && s.branch !== filters.branch) return false;
			if (filters.type && staffTypeOf(s) !== filters.type) return false;
			return !text || [s.name, s.email, s.phone, s.code].join(" ").toLowerCase().includes(text);
		});
	}, [staff, q, filters]);
	const nFilters = [filters.branch, filters.type].filter(Boolean).length;
	const toggle = (s: Staff, active: boolean) => {
		void staffActiveOnServer(s.id, active);
	};

	return (
		<>
			<Screen
				title="Staff"
				right={change ? <HeaderAction icon="plus" label="Add staff" onPress={() => { setPicked(null); setForm("add"); }} /> : undefined}
				list={{
					data: rows,
					keyOf: (s) => s.id,
					empty: <Empty text="No staff found" />,
					joined: true,
					render: (s) => {
						const locked = s.role === "Super Admin";
						return (
							<FindRow
								name={s.name}
								title={s.name}
								sub={`${s.role} · ${branchName(s.branch)}`}
								onPress={() => router.push({ pathname: "/staff/[id]", params: { id: s.id } })}
								chevron={false}
								right={
									<View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
										{change ? (
											// Its own touch target around the switch, so a tap on or beside it toggles and never reaches the row (which opens the detail page).
											<Pressable onPress={() => (locked || s.id === myId ? toast(locked ? "The Super Admin cannot be deactivated" : "You cannot deactivate your own account") : toggle(s, !s.active))} hitSlop={10} accessibilityRole="switch" accessibilityState={{ checked: s.active }} accessibilityLabel={"Active: " + s.name} style={{ paddingHorizontal: 4, paddingVertical: 2 }}>
												<View pointerEvents="none"><Switch value={s.active} trackColor={{ false: colors.border, true: colors.primary }} /></View>
											</Pressable>
										) : <AppText size="sm" color={s.active ? "success" : "muted"}>{s.active ? "Active" : "Inactive"}</AppText>}
										{change && !locked ? (
											<Pressable accessibilityRole="button" accessibilityLabel="More actions" hitSlop={8} onPress={() => setMenu(s)} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
												<Icon name="dots" size={16} color={colors.muted} />
											</Pressable>
										) : null}
									</View>
								}
							/>
						);
					}
				}}
			>
				<View style={{ marginBottom: 12 }}>
					<StatTiles items={[
						{ label: "Staff", value: rows.length, icon: "users", color: "primary" },
						{ label: "Active", value: rows.filter((s) => s.active).length, icon: "check", color: "primary" },
						{ label: "Inactive", value: rows.filter((s) => !s.active).length, icon: "alert", color: "primary" }
					]} />
				</View>
				<SearchFilter value={q} onChange={setQ} placeholder="Name, email or phone" onFilter={() => setFilterSheet(true)} active={nFilters > 0} />
			</Screen>

			<StaffFilterSheet visible={filterSheet} value={filters} showBranch={!scope.isBound} onClose={() => setFilterSheet(false)} onApply={setFilters} />
			<StaffFormSheet visible={form !== ""} staff={form === "edit" ? picked ?? undefined : undefined} onClose={() => { setForm(""); setPicked(null); }} onCreated={setCreds} />
			<ResetPasswordSheet staff={reset} onClose={() => setReset(null)} onGenerated={setCreds} />
			<CredentialsSheet credentials={creds} onClose={() => setCreds(null)} />

			<Sheet visible={!!menu} title={menu?.name ?? ""} onClose={() => setMenu(null)}>
				{menu ? (
					<>
						<Button label="Edit" variant="ghost" block onPress={() => { setPicked(menu); setMenu(null); setForm("edit"); }} />
						<Button label="Change password" variant="ghost" block onPress={() => { setReset(menu); setMenu(null); }} />
					</>
				) : null}
			</Sheet>
		</>
	);
}

function StaffFilterSheet({ visible, value, showBranch, onClose, onApply }: { visible: boolean; value: Filters; showBranch: boolean; onClose: () => void; onApply: (f: Filters) => void }) {
	const branches = useAppSelector((s) => s.branches.branches);
	const [f, setF] = useState(value);
	useOnOpen(visible, () => setF(value));
	return (
		<Sheet
			visible={visible}
			title="Filter staff"
			onClose={onClose}
			footer={
				<View style={{ flexDirection: "row", gap: spacing.s3 }}>
					<Button label="Clear" variant="ghost" flex={1} onPress={() => { onApply(noFilters); onClose(); }} />
					<Button label="Apply" flex={1} onPress={() => { onApply(f); onClose(); }} />
				</View>
			}
		>
			{showBranch ? <SelectField label="Branch" value={f.branch} onChange={(v) => setF((p) => ({ ...p, branch: v }))} placeholder="All branches" options={[["", "All branches"], ...branches.map((b) => [b.id, b.name] as [string, string])]} /> : null}
			<SelectField label="Role" value={f.type} onChange={(v) => setF((p) => ({ ...p, type: v }))} placeholder="All types" options={[["", "All types"], ...STAFF_TYPES]} />
		</Sheet>
	);
}
