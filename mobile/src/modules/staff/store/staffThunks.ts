import { staffRenamed as bookingsRenamed } from "@/modules/bookings/store/bookingSlice";
import { staffRenamed as salesRenamed } from "@/modules/sales/store/saleSlice";
import { setUserName } from "@/modules/settings/store/settingsSlice";
import type { AppDispatch, RootState } from "@/store";
import { updateStaff } from "./staffSlice";
import type { StaffInput } from "../types/staff.types";

type Thunk = (dispatch: AppDispatch, getState: () => RootState) => void;

// Bookings and sales refer to staff by name in this build, so a rename has to follow them.
export const saveStaff = (patch: { id: string } & Partial<StaffInput>): Thunk => (dispatch, getState) => {
	const s = getState();
	const before = s.staff.staff.find((x) => x.id === patch.id);
	if (!before) return;
	dispatch(updateStaff(patch));
	if (patch.name && patch.name !== before.name) {
		dispatch(bookingsRenamed({ from: before.name, to: patch.name }));
		dispatch(salesRenamed({ from: before.name, to: patch.name }));
		if (s.settings.userId === patch.id) dispatch(setUserName(patch.name));
	}
};
