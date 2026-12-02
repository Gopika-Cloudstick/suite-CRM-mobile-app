import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { Enquiry, EnquiryInput, EnquiryStatus } from "../types/enquiry.types";

interface EnquiryState {
	enquiries: Enquiry[];
}

const initialState: EnquiryState = { enquiries: [] };

const enquirySlice = createSlice({
	name: "enquiries",
	initialState,
	reducers: {
		// The enquiries the server has, replacing what the phone held.
		enquiriesLoaded(state, action: PayloadAction<Enquiry[]>) {
			state.enquiries = action.payload;
		},
		addEnquiry(state, action: PayloadAction<Enquiry>) {
			state.enquiries.unshift(action.payload);
		},
		// Edits the details of an enquiry. Status, code, handler and follow-ups are not touched, and a converted
		// enquiry is left alone (it is closed once the booking exists).
		updateEnquiry(state, action: PayloadAction<{ id: string; changes: Partial<EnquiryInput> }>) {
			const e = state.enquiries.find((x) => x.id === action.payload.id);
			if (e && e.status !== "converted") Object.assign(e, action.payload.changes);
		},
		deleteEnquiry(state, action: PayloadAction<string>) {
			const e = state.enquiries.find((x) => x.id === action.payload);
			if (e && e.status !== "converted") state.enquiries = state.enquiries.filter((x) => x.id !== action.payload);
		},
		// Interested / Lost / Cancelled are set by hand. New is where an enquiry starts, Converted is reached only by
		// creating the booking, and a follow-up goes through addFollowUp because it needs a note.
		setEnquiryStatus(state, action: PayloadAction<{ id: string; status: EnquiryStatus }>) {
			const e = state.enquiries.find((x) => x.id === action.payload.id);
			if (e && e.status !== "converted") e.status = action.payload.status;
		},
		// A follow-up always carries a note and who wrote it, and marks the enquiry Follow-up.
		addFollowUp(state, action: PayloadAction<{ id: string; text: string; date: string; by: string }>) {
			const e = state.enquiries.find((x) => x.id === action.payload.id);
			if (!e || e.status === "converted") return;
			e.followups.push([action.payload.text, action.payload.date, action.payload.by]);
			e.status = "followed_up";
		},
		enquiryConverted(state, action: PayloadAction<{ code: string; booking: string }>) {
			const e = state.enquiries.find((x) => x.code === action.payload.code);
			if (!e) return;
			e.status = "converted";
			e.booking = action.payload.booking;
		}
	}
});

export const { enquiriesLoaded, addEnquiry, updateEnquiry, deleteEnquiry, setEnquiryStatus, addFollowUp, enquiryConverted } = enquirySlice.actions;
export default enquirySlice.reducer;
