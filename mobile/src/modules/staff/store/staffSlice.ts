import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { buildDemoPermissions, demoRoles, demoStaff } from "../demo/demo-staff";
import type { PermissionMap, Role, Staff, StaffInput } from "../types/staff.types";

interface StaffState {
	staff: Staff[];
	roles: Role[];
	perms: PermissionMap;
}

const initialState: StaffState = { staff: demoStaff, roles: demoRoles, perms: buildDemoPermissions() };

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
		togglePerm(state, action: PayloadAction<{ role: string; module: string; key: "view" | "change" }>) {
			const { role, module, key } = action.payload;
			const p = state.perms[role][module];
			p[key] = !p[key];
			if (key === "change" && p.change) p.view = true;
			if (key === "view" && !p.view) p.change = false;
		}
	}
});

export const { staffRestored, addStaff, updateStaff, setStaffActive, setStaffPassword, toggleRole, togglePerm } = staffSlice.actions;
export default staffSlice.reducer;
