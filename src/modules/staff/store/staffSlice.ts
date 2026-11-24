import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { buildDemoPermissions, demoRoles, demoStaff } from "../demo/demo-staff";
import type { PermissionMap, Role, Staff } from "../types/staff.types";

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

export const { toggleRole, togglePerm } = staffSlice.actions;
export default staffSlice.reducer;
