import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { Transfer } from "../types/transfer.types";

interface TransferState {
	transfers: Transfer[];
}

const initialState: TransferState = { transfers: [] };

const find = (state: TransferState, id: string) => state.transfers.find((x) => x.id === id);

const transferSlice = createSlice({
	name: "transfers",
	initialState,
	reducers: {
		// The transfers as the server has them.
		transfersLoaded(state, action: PayloadAction<Transfer[]>) {
			state.transfers = action.payload;
		},
		// A transfer of several garments or products is one entry for each of them.
		addTransfers(state, action: PayloadAction<Transfer[]>) {
			state.transfers.unshift(...action.payload);
		},
		// Transfers name their branches, so a renamed branch has to be renamed on them too.
		branchRenamed(state, action: PayloadAction<{ from: string; to: string }>) {
			state.transfers.forEach((t) => {
				if (t.from === action.payload.from) t.from = action.payload.to;
				if (t.to === action.payload.from) t.to = action.payload.to;
			});
		},
		// The day of a scheduled transfer has come: it is now out (temporary) or done (permanent).
		transferStarted(state, action: PayloadAction<string>) {
			const t = find(state, action.payload);
			if (t && t.status === "scheduled") t.status = t.type === "permanent" ? "completed" : "active";
		},
		// A temporary garment transfer came back.
		transferReturned(state, action: PayloadAction<{ id: string; date: string }>) {
			const t = find(state, action.payload.id);
			if (!t || t.status !== "active") return;
			t.status = "returned";
			t.returned = action.payload.date;
			t.returnedQty = t.qty;
		},
		// Some or all of the units of a temporary product transfer came back.
		unitsReturned(state, action: PayloadAction<{ id: string; units: number; date: string }>) {
			const t = find(state, action.payload.id);
			if (!t || t.status !== "active") return;
			t.returnedQty = Math.min(t.qty, t.returnedQty + action.payload.units);
			if (t.returnedQty >= t.qty) {
				t.status = "returned";
				t.returned = action.payload.date;
			}
		},
		transferCancelled(state, action: PayloadAction<{ id: string; reason: string }>) {
			const t = find(state, action.payload.id);
			if (!t || t.status === "cancelled") return;
			t.status = "cancelled";
			t.note = (t.note ? t.note + " · " : "") + "Cancelled: " + action.payload.reason;
		}
	}
});

export const { transfersLoaded, addTransfers, branchRenamed, transferStarted, transferReturned, unitsReturned, transferCancelled } = transferSlice.actions;
export default transferSlice.reducer;
