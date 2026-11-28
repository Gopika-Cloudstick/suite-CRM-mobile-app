import { TODAY } from "@/common/config/appConfig";
import type { AppDispatch, RootState } from "@/store";
import { setGarmentBranch } from "@/modules/inventory/store/inventorySlice";
import { addTransfers, transferCancelled, transferReturned, transferStarted, unitsReturned } from "./transferSlice";
import { outstanding, type Transfer } from "../types/transfer.types";

type Thunk<R = void> = (dispatch: AppDispatch, getState: () => RootState) => R;

/** The most garments or products one transfer can hold. */
export const MAX_TRANSFER_ITEMS = 500;

// A garment can be moved while it is in stock or on a booking that has not been handed over; not while it is out with a customer.
const MOVABLE = ["available", "booked", "ready_to_deliver"];

export interface TransferInput {
	kind: "garment" | "product";
	fromId: string;
	toId: string;
	/** Garment ids, or product ids with the units to send. */
	items: { id: string; qty?: number }[];
	type: "temporary" | "permanent";
	date: string;
	expected: string;
	note: string;
}

const branchName = (s: RootState, id: string) => s.branches.branches.find((b) => b.id === id)?.name ?? "";
const branchId = (s: RootState, name: string) => s.branches.branches.find((b) => b.name === name)?.id;

/** Puts a garment back at the branch it came from. */
function sendBack(dispatch: AppDispatch, s: RootState, t: Transfer) {
	if (t.kind !== "garment") return;
	const g = s.inventory.garments.find((x) => x.id === t.garment) ?? s.inventory.garments.find((x) => x.bc === t.code);
	const home = branchId(s, t.from);
	if (g && home) dispatch(setGarmentBranch({ id: g.id, branch: home, home: "", by: s.settings.user, note: "Returned to " + t.from }));
}

/** Records the transfer: one entry for each garment or product. Returns what is wrong, or "" once it is saved. */
export const createTransfers = (input: TransferInput): Thunk<string> => (dispatch, getState) => {
	const s = getState();
	if (!input.fromId) return "Choose the source branch";
	if (!input.toId) return "Choose the destination branch";
	if (input.fromId === input.toId) return "The destination must be a different branch";
	if (!input.items.length) return input.kind === "garment" ? "Scan, choose or select at least one garment" : "Scan, choose or select at least one product";
	if (input.items.length > MAX_TRANSFER_ITEMS) return "A transfer can hold at most " + MAX_TRANSFER_ITEMS + (input.kind === "garment" ? " garments" : " products");
	if (!input.date) return "Enter the transfer date";
	if (input.type === "temporary") {
		if (!input.expected) return "Expected return date is required for a temporary transfer";
		if (input.expected < input.date) return "The expected return cannot be before the transfer date";
	}
	const open = s.transfers.transfers.filter((t) => t.status === "active" || t.status === "scheduled");
	const out: Transfer[] = [];
	for (const [i, it] of input.items.entries()) {
		const base = { id: "t" + Date.now() + "-" + i, kind: input.kind, from: branchName(s, input.fromId), to: branchName(s, input.toId), type: input.type, date: input.date, expected: input.type === "temporary" ? input.expected : "", returned: "", note: input.note.trim(), by: s.settings.user, returnedQty: 0 };
		const status: Transfer["status"] = input.date > TODAY ? "scheduled" : input.type === "permanent" ? "completed" : "active";
		if (input.kind === "garment") {
			const g = s.inventory.garments.find((x) => x.id === it.id);
			if (!g) return "A garment was not found";
			if (g.branch !== input.fromId) return g.bc + " is not in " + branchName(s, input.fromId);
			if (!MOVABLE.includes(g.status)) return g.bc + " cannot be transferred now (it is " + g.status.replace(/_/g, " ") + ")";
			if (open.some((t) => t.garment === g.id || (t.kind === "garment" && t.code === g.bc))) return g.bc + " is already in a transfer that is not finished";
			out.push({ ...base, name: g.name, code: g.bc, garment: g.id, qty: 1, status });
		} else {
			const p = s.sales.products.find((x) => x.id === it.id);
			if (!p) return "A product was not found";
			const qty = Number(it.qty);
			if (!Number.isInteger(qty) || qty < 1 || qty > p.stock) return p.sku + ": enter 1 to " + p.stock + " units";
			out.push({ ...base, name: p.name, code: p.sku, qty, status });
		}
	}
	dispatch(addTransfers(out));
	// A garment moves to the destination straight away, or on the day for a transfer dated later (see startDueTransfers).
	if (input.date <= TODAY && input.kind === "garment") out.forEach((t) => t.garment && dispatch(setGarmentBranch({ id: t.garment, branch: input.toId, home: input.type === "temporary" ? input.fromId : "", by: s.settings.user, note: t.from + " → " + t.to })));
	return "";
};

/** Transfers dated for a day that has now come start: the garment moves and the transfer is active (or completed). */
export const startDueTransfers = (): Thunk => (dispatch, getState) => {
	const s = getState();
	s.transfers.transfers.filter((t) => t.status === "scheduled" && t.date <= TODAY).forEach((t) => {
		dispatch(transferStarted(t.id));
		const to = branchId(s, t.to);
		if (t.kind === "garment" && t.garment && to) dispatch(setGarmentBranch({ id: t.garment, branch: to, home: t.type === "temporary" ? branchId(s, t.from) : "", by: s.settings.user, note: t.from + " → " + t.to }));
	});
};

/** A temporary garment transfer came back: the garment goes back to the branch it left. */
export const markTransferReturned = (id: string): Thunk<string> => (dispatch, getState) => {
	const s = getState();
	const t = s.transfers.transfers.find((x) => x.id === id);
	if (!t || t.kind !== "garment") return "Transfer not found";
	if (t.type !== "temporary" || t.status !== "active") return "Only a temporary transfer that is out can be marked returned";
	sendBack(dispatch, s, t);
	dispatch(transferReturned({ id, date: TODAY }));
	return "";
};

/** Some or all of the units of a temporary product transfer came back. */
export const returnTransferUnits = (id: string, units: number): Thunk<string> => (dispatch, getState) => {
	const t = getState().transfers.transfers.find((x) => x.id === id);
	if (!t || t.kind !== "product") return "Transfer not found";
	if (t.type !== "temporary" || t.status !== "active") return "Only a temporary transfer that is out can have units returned";
	if (!Number.isInteger(units) || units < 1 || units > outstanding(t)) return "Enter a whole number between 1 and " + outstanding(t);
	dispatch(unitsReturned({ id, units, date: TODAY }));
	return "";
};

/** Cancelling a transfer made by mistake: a garment that had moved goes back (one already back, or not yet moved, stays where it is). */
export const cancelTransfer = (id: string, reason: string): Thunk<string> => (dispatch, getState) => {
	const s = getState();
	const t = s.transfers.transfers.find((x) => x.id === id);
	if (!t) return "Transfer not found";
	if (t.status === "cancelled") return "This transfer is already cancelled";
	if (!reason.trim()) return "Enter the reason for cancelling";
	if (t.status === "active" || t.status === "completed") sendBack(dispatch, s, t);
	dispatch(transferCancelled({ id, reason: reason.trim() }));
	return "";
};
