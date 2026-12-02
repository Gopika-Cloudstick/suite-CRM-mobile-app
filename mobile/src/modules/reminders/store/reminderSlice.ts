import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { Reminder } from "../types/reminder.types";

interface ReminderState {
	reminders: Reminder[];
}

const initialState: ReminderState = { reminders: [] };

const reminderSlice = createSlice({
	name: "reminders",
	initialState,
	reducers: {
		// The reminders as the server has them.
		remindersLoaded(state, action: PayloadAction<Reminder[]>) {
			state.reminders = action.payload;
		},
		setReminderStatus(state, action: PayloadAction<{ id: string; status: Reminder["status"] }>) {
			const r = state.reminders.find((x) => x.id === action.payload.id);
			if (r) r.status = action.payload.status;
		}
	}
});

export const { remindersLoaded, setReminderStatus } = reminderSlice.actions;
export default reminderSlice.reducer;
