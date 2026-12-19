import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { PERMISSION_MODULES } from "../demo/demo-staff";
import { SPECIAL_KEYS, type PermissionMap, type Role, type SpecialKey, type SpecialMap, type Staff, type StaffInput } from "../types/staff.types";

interface StaffState {
	staff: Staff[];
	roles: Role[];
	perms: PermissionMap;
	/** The permissions beyond viewing and changing a module, for each role. */
	special: SpecialMap;
	/** For each role, the server's permissions that are none of the module switches or extra permissions, by server name. */
	extra: Record<string, Record<string, boolean>>;
	/** Every such permission the server has listed, with the module it is shown under. */
	extraCatalog: { name: string; module: string }[];
}

const initialState: StaffState = { staff: [], roles: [], perms: {}, special: {}, extra: {}, extraCatalog: [] };

const staffSlice = createSlice({
	name: "staff",
	initialState,
	reducers: {
		// Sets the accounts: the built-in ones with what was saved on this device laid over them (see store/persist.ts).
		staffRestored(state, action: PayloadAction<Staff[]>) {
			state.staff = action.payload;
		},
		addStaff(state, action: PayloadAction<Staff>) {
			state.staff.push(action.payload);
		},
		updateStaff(state, action: PayloadAction<{ id: string } & Partial<StaffInput>>) {
			const m = state.staff.find((x) => x.id === action.payload.id);
			if (m) Object.assign(m, action.payload);
		},
		setStaffActive(state, action: PayloadAction<{ id: string; active: boolean }>) {
			const m = state.staff.find((x) => x.id === action.payload.id);
			if (m) m.active = action.payload.active;
		},
		setStaffPassword(state, action: PayloadAction<{ id: string; password: string }>) {
			const m = state.staff.find((x) => x.id === action.payload.id);
			if (m) m.password = action.payload.password;
		},
		toggleRole(state, action: PayloadAction<string>) {
			const r = state.roles.find((x) => x.id === action.payload);
			if (r) r.active = !r.active;
		},
		setRoleActive(state, action: PayloadAction<{ id: string; active: boolean }>) {
			const r = state.roles.find((x) => x.id === action.payload.id);
			if (r) r.active = action.payload.active;
		},
		// Roles and permissions saved on this device, laid back over the built-in ones (see store/persist.ts).
		rolesRestored(state, action: PayloadAction<{ roles: Role[]; perms: PermissionMap; special: SpecialMap }>) {
			// A refresh only knows the switches of the signed-in person's own role; every other role arrives empty. An empty
			// role must not wipe switches already read (or just changed) on screen, so those are kept.
			const { roles, perms, special } = action.payload;
			const nextPerms: PermissionMap = {};
			const nextSpecial: SpecialMap = {};
			for (const r of roles) {
				const known = Object.keys(perms[r.id] ?? {}).length > 0;
				const had = Object.keys(state.perms[r.id] ?? {}).length > 0;
				const keep = !known && had;
				nextPerms[r.id] = keep ? state.perms[r.id] : perms[r.id] ?? {};
				nextSpecial[r.id] = keep ? state.special[r.id] : special[r.id] ?? ({} as SpecialMap[string]);
			}
			state.roles = roles;
			state.perms = nextPerms;
			state.special = nextSpecial;
		},
		// A new role starts with every permission on, as on the website; whoever makes it switches off what it should not have.
		addRole(state, action: PayloadAction<{ id: string; name: string; description: string }>) {
			const { id, name, description } = action.payload;
			state.roles.push({ id, name, description, active: true });
			state.perms[id] = Object.fromEntries(PERMISSION_MODULES.map((m) => [m, { view: true, change: true }]));
			state.special[id] = Object.fromEntries(SPECIAL_KEYS.map((k) => [k, true])) as Record<SpecialKey, boolean>;
		},
		updateRole(state, action: PayloadAction<{ id: string; name: string; description: string }>) {
			const r = state.roles.find((x) => x.id === action.payload.id);
			if (!r || r.system) return;
			const before = r.name;
			r.name = action.payload.name;
			r.description = action.payload.description;
			// People hold a role by its name in this build, so a renamed role has to follow them.
			if (before !== r.name) state.staff.forEach((s) => { if (s.role === before) s.role = r.name; });
		},
		deleteRole(state, action: PayloadAction<string>) {
			const r = state.roles.find((x) => x.id === action.payload);
			if (!r || r.system || state.staff.some((s) => s.role === r.name)) return;
			state.roles = state.roles.filter((x) => x.id !== action.payload);
			delete state.perms[action.payload];
			delete state.special[action.payload];
			delete state.extra[action.payload];
		},
		setPerm(state, action: PayloadAction<{ role: string; module: string; key: "view" | "change"; value: boolean }>) {
			const { role, module, key, value } = action.payload;
			if (state.roles.find((r) => r.id === role)?.system) return;
			if (!state.perms[role]) state.perms[role] = {};
			if (!state.perms[role][module]) state.perms[role][module] = { view: false, change: false };
			const p = state.perms[role][module];
			if (!p) return;
			p[key] = value;
								},
		setSpecial(state, action: PayloadAction<{ role: string; key: SpecialKey; value: boolean }>) {
			if (state.roles.find((r) => r.id === action.payload.role)?.system) return;
			if (!state.special[action.payload.role]) state.special[action.payload.role] = {} as SpecialMap[string];
			state.special[action.payload.role][action.payload.key] = action.payload.value;
		},
		// Every permission of a role on or off at once.
		setAllPerms(state, action: PayloadAction<{ role: string; value: boolean }>) {
			const { role, value } = action.payload;
			if (state.roles.find((r) => r.id === role)?.system) return;
			PERMISSION_MODULES.forEach((m) => { state.perms[role][m] = { view: value, change: value }; });
			SPECIAL_KEYS.forEach((k) => { state.special[role][k] = value; });
			state.extra[role] = Object.fromEntries(state.extraCatalog.map((p) => [p.name, value]));
		},
		setExtra(state, action: PayloadAction<{ role: string; name: string; value: boolean }>) {
			const { role, name, value } = action.payload;
			if (state.roles.find((r) => r.id === role)?.system) return;
			state.extra[role] = { ...(state.extra[role] ?? {}), [name]: value };
		},
		// The server's permissions that have no fixed switch in the app, as a role read lists them (merged by name).
		extraPermissionsSeen(state, action: PayloadAction<{ name: string; module: string }[]>) {
			const known = new Set(state.extraCatalog.map((p) => p.name));
			action.payload.forEach((p) => { if (!known.has(p.name)) { known.add(p.name); state.extraCatalog.push(p); } });
		},
		// Puts a role's permissions back as they were (the Undo after Grant all or Revoke all).
		rolePermsRestored(state, action: PayloadAction<{ role: string; perms: PermissionMap[string]; special: SpecialMap[string]; extra?: Record<string, boolean> }>) {
			const { role, perms, special, extra } = action.payload;
			// The server's extra switches are shown as read even for a system role (where they cannot be changed).
			if (extra) state.extra[role] = extra;
			if (state.roles.find((r) => r.id === role)?.system) return;
			state.perms[role] = perms;
			state.special[role] = special;
		},
		togglePerm(state, action: PayloadAction<{ role: string; module: string; key: "view" | "change" }>) {
			const { role, module, key } = action.payload;
			const p = state.perms[role][module];
			p[key] = !p[key];
								}
	}
});

export const { staffRestored, addStaff, updateStaff, setStaffActive, setStaffPassword, toggleRole, setRoleActive, togglePerm, rolesRestored, addRole, updateRole, deleteRole, setPerm, setSpecial, setAllPerms, rolePermsRestored, setExtra, extraPermissionsSeen } = staffSlice.actions;
export default staffSlice.reducer;
