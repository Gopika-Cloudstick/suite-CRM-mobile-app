import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { demoReminders } from "../demo/demo-reminders";
import type { Reminder } from "../types/reminder.types";

interface ReminderState {
	reminders: Reminder[];
}

const initialState: ReminderState = { reminders: demoReminders };

const reminderSlice = createSlice({
	name: "reminders",
	initialState,
	reducers: {
		setReminderStatus(state, action: PayloadAction<{ id: string; status: Reminder["status"] }>) {
			const r = state.reminders.find((x) => x.id === action.payload.id);
			if (r) r.status = action.payload.status;
		}
	}
});

export const { setReminderStatus } = reminderSlice.actions;
export default reminderSlice.reducer;
