import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { ChipRow } from "@/common/components/ui/Chips";
import { Avatar } from "@/common/components/ui/Avatar";
import { Empty } from "@/common/components/ui/Empty";
import { SelectField, SwitchRow } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { useCan, useInScope, useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { spacing } from "@/common/theme/tokens";
import { dfmt } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { CredentialsSheet, type Credentials } from "../components/CredentialsSheet";
import { ResetPasswordSheet } from "../components/ResetPasswordSheet";
import { StaffFormSheet } from "../components/StaffFormSheet";
import { setStaffActive } from "../store/staffSlice";
import type { Staff } from "../types/staff.types";
import { STAFF_TYPES, staffTypeOf, typeLabel } from "../utils/staffTypes";

interface Filters {
	branch: string;
	type: string;
}
const noFilters: Filters = { branch: "", type: "" };

export default function StaffPage() {
	const dispatch = useAppDispatch();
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
		dispatch(setStaffActive({ id: s.id, active }));
		toast(active ? "Staff activated" : "Staff deactivated");
	};

	return (
		<>
			<Screen
				title="Staff"
				fab={change ? { label: "Add staff", onPress: () => { setPicked(null); setForm("add"); } } : undefined}
				list={{
					data: rows,
					keyOf: (s) => s.id,
					empty: <Empty text="No staff found" />,
					render: (s) => {
						const locked = s.role === "Super Admin";
						return (
							<Card style={{ marginTop: 0, gap: 8 }}>
								<Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/staff/[id]", params: { id: s.id } })} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
									<Avatar name={s.name} />
									<View style={{ flex: 1, minWidth: 0 }}>
										<AppText weight="bold" numberOfLines={1}>{s.name}</AppText>
										<AppText size="sm" color="muted" mono>{s.code}</AppText>
										<AppText size="sm" color="muted" numberOfLines={1}>{s.email}</AppText>
									</View>
									<Pill label={typeLabel(staffTypeOf(s))} color="primary" />
								</Pressable>
								<View style={{ gap: 2 }}>
									<AppText size="sm" color="muted">Contact {s.phone || "-"}</AppText>
									<AppText size="sm" color="muted">Role {s.role} · Branch {branchName(s.branch)}</AppText>
									<AppText size="sm" color="muted">Max discount {s.maxDiscount}% · Joined {dfmt(s.joined)}</AppText>
								</View>
								{change ? (
									<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
										<View style={{ flex: 1 }}>
											<SwitchRow label={s.active ? "Active" : "Inactive"} value={s.active} onChange={(v) => (locked || s.id === myId ? toast(locked ? "The Super Admin cannot be deactivated" : "You cannot deactivate yourself") : toggle(s, v))} />
										</View>
										{locked ? null : <Button label="Edit" size="sm" variant="ghost" onPress={() => setMenu(s)} />}
									</View>
								) : (
									<Pill label={s.active ? "Active" : "Inactive"} color={s.active ? "success" : "statusRetired"} />
								)}
							</Card>
						);
					}
				}}
			>
				<SearchBox value={q} onChangeText={setQ} placeholder="Search by staff ID, name, email or phone" />
				<View style={{ marginTop: spacing.s3, marginBottom: spacing.s3, flexDirection: "row", alignItems: "center", gap: spacing.s2 }}>
					<ChipRow options={[["f", nFilters ? `Filters (${nFilters})` : "Filters"]]} value={nFilters ? "f" : ""} onChange={() => setFilterSheet(true)} bleed={false} />
					<AppText size="sm" color="muted">{rows.length} {rows.length === 1 ? "person" : "people"}</AppText>
				</View>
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
