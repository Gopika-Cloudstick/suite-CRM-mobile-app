import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { demoTransfers } from "../demo/demo-transfers";
import type { Transfer } from "../types/transfer.types";

interface TransferState {
	transfers: Transfer[];
}

const initialState: TransferState = { transfers: demoTransfers };

const transferSlice = createSlice({
	name: "transfers",
	initialState,
	reducers: {
		addTransfer(state, action: PayloadAction<Transfer>) {
			state.transfers.unshift(action.payload);
		},
		setTransferStatus(state, action: PayloadAction<{ id: string; status: Transfer["status"]; returned?: string; note?: string }>) {
			const t = state.transfers.find((x) => x.id === action.payload.id);
			if (!t) return;
			t.status = action.payload.status;
			if (action.payload.returned) t.returned = action.payload.returned;
			if (action.payload.note !== undefined) t.note = action.payload.note;
		}
	}
});

export const { addTransfer, setTransferStatus } = transferSlice.actions;
export default transferSlice.reducer;
