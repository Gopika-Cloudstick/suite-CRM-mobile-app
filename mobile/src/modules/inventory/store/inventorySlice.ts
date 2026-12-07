import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { nowStamp } from "@/common/utils/format";
import type { AccessoryItem, Category, DamageRecord, Garment, GarmentFilters, GarmentStatus, Movement, MovementType } from "../types/inventory.types";

interface InventoryState {
	garments: Garment[];
	categories: Category[];
	accessories: AccessoryItem[];
	movements: Movement[];
	damages: DamageRecord[];
	filters: GarmentFilters;
}

export const blankFilters: GarmentFilters = { size: "", color: "", cat: "", branch: "" };

const initialState: InventoryState = { garments: [], categories: [], accessories: [], movements: [], damages: [], filters: blankFilters };

const same = (a: { name: string; price: number }, b: { name: string; price: number }) => a.name === b.name && a.price === b.price;

// Writes one line to the movement history of a garment.
function log(state: InventoryState, g: Garment, type: MovementType, by: string | undefined, note = "", change: { from?: string; to?: string; branch?: string } = {}) {
	state.movements.push({ id: "m" + (state.movements.length + 1), gid: g.id, at: nowStamp(), type, from: change.from, to: change.to, branch: change.branch ?? g.branch, by: by || "System", note });
}

const find = (state: InventoryState, id: string) => state.garments.find((x) => x.id === id);

// The damage still being dealt with on a garment (reported or in repair).
const openDamage = (state: InventoryState, gid: string) => state.damages.find((d) => d.gid === gid && (d.status === "reported" || d.status === "in_repair"));

const inventorySlice = createSlice({
	name: "inventory",
	initialState,
	reducers: {
		// Garments, categories and accessories as the server has them.
		inventoryLoaded(state, action: PayloadAction<{ garments: Garment[]; categories: Category[]; accessories: AccessoryItem[]; movements?: Movement[] }>) {
			if (action.payload.movements) state.movements = action.payload.movements;
			state.garments = action.payload.garments;
			state.categories = action.payload.categories;
			// An accessory still being saved is not on the server's list yet; a refresh must not make it vanish.
			const saving = state.accessories.filter((a) => a.id.startsWith("tmp-"));
			state.accessories = saving.length ? [...action.payload.accessories, ...saving] : action.payload.accessories;
		},
		setGarmentStatus(state, action: PayloadAction<{ id: string; status: GarmentStatus; reason?: string; by?: string }>) {
			const g = find(state, action.payload.id);
			if (!g || g.status === action.payload.status) return;
			const from = g.status;
			g.status = action.payload.status;
			if (action.payload.status === "retired" && action.payload.reason) g.retireReason = action.payload.reason;
			const type: MovementType = g.status === "retired" ? "retired" : g.status === "damaged" ? "damaged" : from === "inspection" ? "inspection_result" : "status_change";
			log(state, g, type, action.payload.by, action.payload.reason ?? "", { from, to: g.status });
		},
		// A stock transfer moves the garment: it now belongs to (and is counted at) the other branch. While a garment is on a
		// temporary transfer its `home` is the branch it will go back to; a permanent move (or the return) clears it.
		setGarmentBranch(state, action: PayloadAction<{ id: string; branch: string; home?: string; by?: string; note?: string }>) {
			const g = find(state, action.payload.id);
			if (!g || g.branch === action.payload.branch) return;
			const from = g.branch;
			log(state, g, "transfer_out", action.payload.by, action.payload.note ?? "", { branch: from });
			g.branch = action.payload.branch;
			g.home = action.payload.home || undefined;
			log(state, g, "transfer_in", action.payload.by, action.payload.note ?? "", { branch: g.branch });
		},
		countRental(state, action: PayloadAction<string>) {
			const g = find(state, action.payload);
			if (g) g.rents += 1;
		},
		addGarments(state, action: PayloadAction<{ list: Garment[]; by?: string }>) {
			action.payload.list.forEach((g) => {
				state.garments.push(g);
				log(state, g, "stock_in", action.payload.by, "Purchase", { to: g.status });
			});
		},
		// Changes the details of a garment. Its status, branch and rental count are not changed here.
		updateGarment(state, action: PayloadAction<{ id: string; patch: Partial<Omit<Garment, "id" | "bc" | "status" | "branch" | "rents">>; by?: string }>) {
			const g = find(state, action.payload.id);
			if (!g) return;
			const was = g.active;
			Object.assign(g, action.payload.patch);
			if (was && !g.active) log(state, g, "stock_out", action.payload.by, "Made inactive");
			if (!was && g.active) log(state, g, "stock_in", action.payload.by, "Made active again");
		},
		// The garment leaves stock; its history stays.
		removeGarment(state, action: PayloadAction<{ id: string; reason: string; by?: string }>) {
			const g = find(state, action.payload.id);
			if (!g || !g.active) return;
			g.active = false;
			log(state, g, "stock_out", action.payload.by, action.payload.reason);
		},
		setGarmentAccessories(state, action: PayloadAction<{ id: string; ids: string[] }>) {
			const g = find(state, action.payload.id);
			if (!g) return;
			const chosen = state.accessories.filter((a) => action.payload.ids.includes(a.id));
			// An accessory the garment already has keeps its id, because bookings refer to it by that id.
			g.acc = chosen.map((a) => g.acc.find((x) => same(x, a)) ?? { id: a.id, name: a.name, price: a.price });
		},
		markDamaged(state, action: PayloadAction<{ id: string; description: string; missing: string; by?: string }>) {
			const g = find(state, action.payload.id);
			if (!g) return;
			const from = g.status;
			g.status = "damaged";
			const at = nowStamp();
			state.damages.push({ id: "d" + (state.damages.length + 1), gid: g.id, description: action.payload.description, missing: action.payload.missing, status: "reported", repairCost: 0, at, events: [{ status: "reported", at, by: action.payload.by || "System", note: action.payload.description }] });
			log(state, g, "damaged", action.payload.by, action.payload.description, { from, to: "damaged" });
		},
		startRepair(state, action: PayloadAction<{ id: string; cost: number; note: string; by?: string }>) {
			const g = find(state, action.payload.id);
			if (!g) return;
			const at = nowStamp();
			let d = openDamage(state, g.id);
			// A garment that came back damaged from a rental has no damage record yet; the repair starts one.
			if (!d) {
				d = { id: "d" + (state.damages.length + 1), gid: g.id, description: "Damaged", missing: "", status: "reported", repairCost: 0, at, events: [] };
				state.damages.push(d);
				d = state.damages[state.damages.length - 1];
			}
			d.status = "in_repair";
			d.repairCost = action.payload.cost;
			d.events.push({ status: "in_repair", at, by: action.payload.by || "System", note: action.payload.note, repairCost: action.payload.cost });
			log(state, g, "repair_started", action.payload.by, action.payload.note);
		},
		// The repair is done and the garment goes back to available stock.
		finishRepair(state, action: PayloadAction<{ id: string; note: string; by?: string }>) {
			const g = find(state, action.payload.id);
			if (!g) return;
			const d = openDamage(state, g.id);
			if (d) {
				d.status = "resolved";
				d.events.push({ status: "resolved", at: nowStamp(), by: action.payload.by || "System", note: action.payload.note });
			}
			const from = g.status;
			g.status = "available";
			log(state, g, "repaired", action.payload.by, action.payload.note, { from, to: "available" });
		},
		writeOff(state, action: PayloadAction<{ id: string; reason: string; by?: string }>) {
			const g = find(state, action.payload.id);
			if (!g) return;
			const d = openDamage(state, g.id);
			if (d) {
				d.status = "written_off";
				d.events.push({ status: "written_off", at: nowStamp(), by: action.payload.by || "System", note: action.payload.reason });
			}
			const from = g.status;
			g.status = "retired";
			g.retireReason = action.payload.reason;
			log(state, g, "written_off", action.payload.by, action.payload.reason, { from, to: "retired" });
		},
		addCategory(state, action: PayloadAction<{ name: string; image?: string }>) {
			state.categories.push({ name: action.payload.name, active: true, image: action.payload.image });
		},
		// Renaming a category renames it on its garments too.
		updateCategory(state, action: PayloadAction<{ name: string; to: string; image?: string }>) {
			const c = state.categories.find((x) => x.name === action.payload.name);
			if (!c) return;
			c.name = action.payload.to;
			if (action.payload.image !== undefined) c.image = action.payload.image || undefined;
			state.garments.forEach((g) => { if (g.cat === action.payload.name) g.cat = action.payload.to; });
			if (state.filters.cat === action.payload.name) state.filters.cat = action.payload.to;
		},
		setCategoryActive(state, action: PayloadAction<{ name: string; active: boolean }>) {
			const c = state.categories.find((x) => x.name === action.payload.name);
			if (c) c.active = action.payload.active;
		},
		deleteCategory(state, action: PayloadAction<string>) {
			state.categories = state.categories.filter((c) => c.name !== action.payload);
			if (state.filters.cat === action.payload) state.filters.cat = "";
		},
		// Shown at once under a temporary id while the server is still saving it.
		addAccessory(state, action: PayloadAction<AccessoryItem>) {
			state.accessories.push(action.payload);
		},
		// The server answered: the temporary row becomes the real one, or goes away if the server refused it.
		accessoryReplaced(state, action: PayloadAction<{ tempId: string; item?: AccessoryItem }>) {
			const i = state.accessories.findIndex((x) => x.id === action.payload.tempId);
			if (i < 0) return;
			const { tempId, item } = action.payload;
			if (item) state.accessories[i] = item;
			else state.accessories.splice(i, 1);
			// Garments that already carry the placeholder (added to a garment before the server answered) follow it.
			state.garments.forEach((g) => {
				if (!g.acc.some((x) => x.id === tempId)) return;
				g.acc = item ? g.acc.map((x) => (x.id === tempId ? { ...x, id: item.id } : x)) : g.acc.filter((x) => x.id !== tempId);
			});
		},
		// Changing an accessory changes it on the garments that carry it.
		updateAccessory(state, action: PayloadAction<{ id: string; name: string; price: number }>) {
			const a = state.accessories.find((x) => x.id === action.payload.id);
			if (!a) return;
			const old = { name: a.name, price: a.price };
			a.name = action.payload.name;
			a.price = action.payload.price;
			state.garments.forEach((g) => g.acc.forEach((x) => { if (same(x, old)) { x.name = a.name; x.price = a.price; } }));
		},
		setAccessoryActive(state, action: PayloadAction<{ id: string; active: boolean }>) {
			const a = state.accessories.find((x) => x.id === action.payload.id);
			if (a) a.active = action.payload.active;
		},
		// Deleting an accessory takes it off the garments that carry it.
		deleteAccessory(state, action: PayloadAction<string>) {
			const a = state.accessories.find((x) => x.id === action.payload);
			if (!a) return;
			state.garments.forEach((g) => { g.acc = g.acc.filter((x) => !same(x, a)); });
			state.accessories = state.accessories.filter((x) => x.id !== a.id);
		},
		setFilters(state, action: PayloadAction<GarmentFilters>) {
			state.filters = action.payload;
		}
	}
});

export const { setGarmentStatus, setGarmentBranch, countRental, addGarments, updateGarment, removeGarment, setGarmentAccessories, markDamaged, startRepair, finishRepair, writeOff, addCategory, updateCategory, setCategoryActive, deleteCategory, addAccessory, accessoryReplaced, updateAccessory, setAccessoryActive, deleteAccessory, setFilters , inventoryLoaded } = inventorySlice.actions;
export default inventorySlice.reducer;
