import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { demoEnquiries } from "../demo/demo-enquiries";
import type { Enquiry, EnquiryStatus } from "../types/enquiry.types";

interface EnquiryState {
	enquiries: Enquiry[];
}

const initialState: EnquiryState = { enquiries: demoEnquiries };

const enquirySlice = createSlice({
	name: "enquiries",
	initialState,
	reducers: {
		addEnquiry(state, action: PayloadAction<Enquiry>) {
			state.enquiries.unshift(action.payload);
		},
		setEnquiryStatus(state, action: PayloadAction<{ id: string; status: EnquiryStatus }>) {
			const e = state.enquiries.find((x) => x.id === action.payload.id);
			if (e) e.status = action.payload.status;
		},
		addFollowUp(state, action: PayloadAction<{ id: string; text: string; date: string }>) {
			const e = state.enquiries.find((x) => x.id === action.payload.id);
			if (!e) return;
			e.followups.push([action.payload.text, action.payload.date]);
			if (e.status === "new") e.status = "followed_up";
		},
		enquiryConverted(state, action: PayloadAction<{ code: string; booking: string }>) {
			const e = state.enquiries.find((x) => x.code === action.payload.code);
			if (!e) return;
			e.status = "converted";
			e.booking = action.payload.booking;
		}
	}
});

export const { addEnquiry, setEnquiryStatus, addFollowUp, enquiryConverted } = enquirySlice.actions;
export default enquirySlice.reducer;
