import { findModulePermissionIds } from "@/common/api/mappers";
import { extraSetOnServer, loadRolePermissions, permissionSetOnServer, permissionsAllOnServer, roleActiveOnServer, roleDeleteOnServer, specialSetOnServer } from "@/common/api/writes";
import { useEffect, useState } from "react";
import { Switch, View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Banner } from "@/common/components/ui/Feedback";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { SwitchRow } from "@/common/components/ui/Fields";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { radius } from "@/common/theme/tokens";
import { PickRow, Row } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { useCan } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { RoleFormSheet } from "../components/RoleFormSheet";
import { SensitiveAccessSheet } from "../components/SensitiveAccessSheet";
import { rolePermsRestored } from "../store/staffSlice";
import type { PermissionMap, SpecialMap } from "../types/staff.types";
import { permissionRows, type PermissionRow } from "../utils/permissionList";

interface Undo {
	role: string;
	message: string;
	perms: PermissionMap[string];
	special: SpecialMap[string];
	extra?: Record<string, boolean>;
}

// Choose what each role can see and do. A change is saved the moment it is made.
export default function RolesPage() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const can = useCan();
	const mayChange = can("Role", "change");
	const { roles, perms, special, extra, extraCatalog, staff } = useAppSelector((s) => s.staff);
	const [rid, setRid] = useState(() => (roles.find((r) => !r.system) ?? roles[0]).id);
	const [q, setQ] = useState("");
	const [form, setForm] = useState<"" | "new" | "edit">("");
	const [deleting, setDeleting] = useState(false);
	const [sensitive, setSensitive] = useState<PermissionRow | null>(null);
	const [all, setAll] = useState<boolean | null>(null);
	const [review, setReview] = useState(false);
	const [undo, setUndo] = useState<Undo | null>(null);

	const role = roles.find((r) => r.id === rid) ?? roles[0];
	// A role's switches are read from the server when it is opened.
	useEffect(() => { if (role) void loadRolePermissions(role.id); }, [role?.id]); // eslint-disable-line react-hooks/exhaustive-deps
	const users = (name: string) => staff.filter((s) => s.role === name).length;
	const nUsers = users(role.name);
	const locked = !!role.system || !mayChange;
	const rows = permissionRows((m) => findModulePermissionIds(role.id, m, "change").length > 0, extraCatalog);
	const valueOf = (r: PermissionRow) => (r.kind === "view" || r.kind === "change" ? !!perms[role.id]?.[r.module]?.[r.kind] : r.kind === "server" ? !!extra[role.id]?.[r.server ?? ""] : !!special[role.id]?.[r.kind]);
	const on = rows.filter(valueOf).length;
	const query = q.trim().toLowerCase();
	const shown = rows.filter((r) => !query || (r.name + " " + r.description + " " + r.module).toLowerCase().includes(query));
	const modules = [...new Set(shown.map((r) => r.module))];
	const tag = role.system ? "System role" : !role.active ? "Inactive" : "Active";

	const set = (r: PermissionRow, value: boolean) => {
		setUndo(null);
		const done = (ok: unknown) => { if (ok) toast((value ? "Granted '" : "Revoked '") + r.name + (value ? "' to " : "' from ") + role.name + ". Saved."); };
		if (r.kind === "view" || r.kind === "change") void permissionSetOnServer(role.id, r.module, r.kind, value).then(done);
		else if (r.kind === "server") void extraSetOnServer(role.id, r.server ?? "", value).then(done);
		else void specialSetOnServer(role.id, r.kind, value).then(done);
	};
	// A sensitive permission asks first when it is granted; taking one away does not.
	const toggle = (r: PermissionRow, value: boolean) => (value && r.sensitive ? setSensitive(r) : set(r, value));

	const applyAll = (value: boolean) => {
		setUndo(null);
		setAll(null);
		void permissionsAllOnServer(role.id, value);
	};

	const sw = (r: PermissionRow) => (
		<Switch value={valueOf(r)} disabled={locked} onValueChange={(v) => toggle(r, v)} accessibilityLabel={r.name} trackColor={{ false: colors.border, true: colors.primary }} thumbColor={colors.white} />
	);

	return (
		<>
			<Screen title="Roles & Permissions">
				<AppText size="sm" color="muted" style={{ marginBottom: 12 }}>Choose what each role can see and do. A change is saved the moment you make it. People already signed in get it when they sign in again.</AppText>

				<Card collapsible title="Roles" actions={mayChange ? <Button label="New role" size="sm" onPress={() => setForm("new")} /> : undefined}>
					<View style={{ gap: 8 }}>
						{roles.map((r) => (
							<PickRow key={r.id} title={r.name} subtitle={`${users(r.name)} ${users(r.name) === 1 ? "user" : "users"}${r.system ? " · system" : ""}${!r.active ? " · inactive" : ""}`} on={r.id === role.id} onPress={() => { setRid(r.id); setUndo(null); }} />
						))}
					</View>
				</Card>

				<Card collapsible title={role.name + " permissions"}>
					<View style={{ gap: 12 }}>
						<Row gap={8}>
							<Pill label={tag} color={tag === "Active" ? "success" : tag === "Inactive" ? "danger" : "muted"} />
							<AppText size="sm" color="muted">{on} of {rows.length} on</AppText>
						</Row>
						{role.description ? <AppText size="sm" color="muted">{role.description}</AppText> : null}

						{role.system ? <Banner color="info" title="System role" text="This is a system role. Its permissions are fixed and cannot be changed." /> : null}
						{!role.system && !role.active ? <Banner color="warning" title="Inactive role" text="People assigned to this role cannot sign in until it is activated again." /> : null}
						{!mayChange ? <AppText size="sm" color="muted">You can view roles. Only someone who may change roles and permissions can edit them.</AppText> : null}

						{mayChange && !role.system ? (
							<>
								<SwitchRow label={role.active ? "Active" : "Inactive"} value={role.active} onChange={() => { void roleActiveOnServer(role.id, !role.active); }} />
								<Row>
									<Button label="Edit role" size="sm" variant="ghost" flex={1} onPress={() => setForm("edit")} />
									<Button label="Delete role" size="sm" variant="danger" flex={1} onPress={() => (nUsers ? toast("A role that still has people assigned cannot be deleted") : setDeleting(true))} />
								</Row>
							</>
						) : null}
						<Row>
							<Button label="Review sensitive access" size="sm" variant="ghost" flex={1} onPress={() => setReview(true)} />
						</Row>
						{mayChange ? (
							<Row>
								<Button label="Grant all" size="sm" variant="ghost" flex={1} disabled={locked} onPress={() => setAll(true)} />
								<Button label="Revoke all" size="sm" variant="ghost" flex={1} disabled={locked} onPress={() => setAll(false)} />
							</Row>
						) : null}

						{undo && undo.role === role.id ? (
							<View style={{ padding: 12, borderRadius: radius.md, backgroundColor: colors.surface2 }}>
								<AppText>{undo.message}. Saved.</AppText>
								<View style={{ marginTop: 8 }}>
									<Button label="Undo" size="sm" variant="ghost" onPress={() => { dispatch(rolePermsRestored({ role: undo.role, perms: undo.perms, special: undo.special, extra: undo.extra })); setUndo(null); toast("Change undone"); }} />
								</View>
							</View>
						) : null}

						<SearchBox flat value={q} onChangeText={setQ} placeholder="Search permissions" />
					</View>
				</Card>

				{modules.length ? modules.map((m) => {
					const list = shown.filter((r) => r.module === m);
					const all = rows.filter((r) => r.module === m);
					return (
						<Card key={m} title={m} actions={<AppText size="sm" color="muted">{all.filter(valueOf).length}/{all.length}</AppText>}>
							{list.map((r, i) => (
								<View key={r.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.border }}>
									<View style={{ flex: 1, gap: 2 }}>
										<Row gap={6}>
											<AppText weight="semibold" style={{ flexShrink: 1 }}>{r.name}</AppText>
											{r.sensitive ? <Pill label="Sensitive" color="warning" /> : null}
										</Row>
										<AppText size="sm" color="muted">{r.description}</AppText>
									</View>
									{sw(r)}
								</View>
							))}
						</Card>
					);
				}) : <Empty text="No permissions found" />}
			</Screen>

			<RoleFormSheet visible={form !== ""} role={form === "edit" ? role : null} onClose={() => setForm("")} onCreated={(id) => { setRid(id); setUndo(null); }} />
			<SensitiveAccessSheet visible={review} onClose={() => setReview(false)} />

			<ConfirmSheet
				visible={!!sensitive}
				title="Grant a sensitive permission?"
				text={sensitive ? `Give '${sensitive.name}' to ${role.name} (${nUsers} ${nUsers === 1 ? "user" : "users"})? ${sensitive.description}` : ""}
				label="Grant"
				onClose={() => setSensitive(null)}
				onConfirm={() => { const r = sensitive; setSensitive(null); if (r) set(r, true); }}
			/>
			<ConfirmSheet
				visible={all !== null}
				title={all ? "Grant all permissions?" : "Revoke all permissions?"}
				text={(all ? `Every one of the ${rows.length} permissions will be given to '${role.name}'` : `Every permission will be taken away from '${role.name}'`) + `, which affects ${nUsers} ${nUsers === 1 ? "user" : "users"}. You can undo it right after.`}
				label={all ? "Grant all" : "Revoke all"}
				danger={all === false}
				onClose={() => setAll(null)}
				onConfirm={() => applyAll(all === true)}
			/>
			<ConfirmSheet
				visible={deleting}
				title="Delete role"
				text={`Delete '${role.name}' and all of its permissions? This cannot be undone. A role that still has people assigned cannot be deleted.`}
				label="Delete"
				onClose={() => setDeleting(false)}
				onConfirm={() => { const next = roles.find((r) => r.id !== role.id && !r.system) ?? roles.find((r) => r.id !== role.id)!; setDeleting(false); void roleDeleteOnServer(role.id).then((ok) => { if (ok) setRid(next.id); }); }}
			/>
		</>
	);
}
