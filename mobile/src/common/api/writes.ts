// Changes made in the app are sent to the server. The screens update at once (so nothing waits on the network), then the
// server's answer is loaded back: what the server accepted replaces what the screen guessed, and a change the server
// refused is shown to the person and undone.
import type { SpecialKey } from "@/modules/staff/types/staff.types";
import type { AppSettings } from "@/modules/settings/types/settings.types";
import { api, ApiError, isLocalFile, snapshotFile, uploadFile } from "./client";
import { accessoryAlias, mapYear, alterationIds, getRawSettings, mapRolePermissions, findModulePermissionIds, findSpecialPermissionIds, extraPermissionId, apiBookingId, categoryIds, expenseCatIds, invoiceIds, itemIds, numId, reminderLinks, saleCatIds, voucherIds } from "./mappers";
import { beginWrite, endWrite, refreshLists, syncAll, type ListKey } from "./sync";
import { toast } from "@/common/utils/toast";
import { productHistoryLoaded, setProductActive, setSaleCategoryActive } from "@/modules/sales/store/saleSlice";
import { setCategoryActive, setAccessoryActive, addAccessory, accessoryReplaced, setGarmentAccessories, updateGarment, markDamaged, startRepair, finishRepair, writeOff } from "@/modules/inventory/store/inventorySlice";
import type { AccessoryItem } from "@/modules/inventory/types/inventory.types";
import { categoryActiveSet } from "@/modules/expenses/store/expenseSlice";
import { setStaffActive, setRoleActive, setPerm, setSpecial, setAllPerms, rolePermsRestored, setExtra, extraPermissionsSeen, addRole, updateRole, deleteRole } from "@/modules/staff/store/staffSlice";
import type { ProductEvent } from "@/modules/sales/types/sale.types";
import { addNote, customerNotesLoaded } from "@/modules/customers/store/customerSlice";
import { store } from "@/store";
import { setBranchActive, yearsLoaded } from "@/modules/branches/store/branchSlice";
import { nbTotals } from "@/modules/bookings/utils/draftMath";
import type { BookingDraft } from "@/modules/bookings/types/booking.types";
import type { Customer } from "@/modules/customers/types/customer.types";

const pendingAcc = new Set<Promise<unknown>>();
const aid = (id: string) => accessoryAlias.get(id) ?? id;
// An accessory still being created has no real id yet. Only a write that sends accessory ids waits for the answer (normally already in);
// every other write goes out at once instead of queueing behind it.
const accReady = (): Promise<unknown> => (pendingAcc.size ? Promise.allSettled([...pendingAcc]) : Promise.resolve());

const msg = (e: unknown) => (e instanceof Error ? e.message : "The server could not do that");

// Every write goes through here. While it is on its way a refresh cannot overwrite the screen with older values, and when it ends
// (accepted or refused) the app's data is read again in the background. Nothing on screen waits for that refresh.
async function tracked<T>(task: () => Promise<T>): Promise<T> {
	beginWrite();
	try {
		return await task();
	} finally {
		endWrite();
	}
}

export function writeThrough(task: () => Promise<unknown>, done?: string): void {
	void tracked(task)
		.then(() => { if (done) toast(done); })
		.catch((e) => toast(msg(e)));
}

// A switch or toggle: the screen changes in the same moment as the touch, the server is told afterwards, and the change is undone
// (with the server's reason) only if the server refuses it. Resolves to whether the server accepted it.
async function flip(apply: () => void, undo: () => void, call: () => Promise<unknown>, done?: string): Promise<boolean> {
	apply();
	try {
		await tracked(call);
		if (done) toast(done);
		return true;
	} catch (e) {
		undo();
		toast(msg(e));
		return false;
	}
}

const bid = (no: string) => {
	const id = apiBookingId(no);
	if (!id) throw new Error("This booking is not on the server yet. Pull down to refresh.");
	return id;
};
const staffId = (name: string) => {
	const s = store.getState().staff.staff.find((x) => x.name === name);
	return s ? numId(s.id) : undefined;
};

// ---- Bookings ----

// A booking is made on the server first, so the booking number the person sees is the real one.
export async function createBookingOnServer(draft: BookingDraft): Promise<string> {
	await accReady();
	const s = store.getState();
	const branch = s.branches.branches.find((b) => b.id === draft.branch)!;
	const t = nbTotals(draft, s.inventory.garments, s.settings, branch, 100);
	const known = /^\d+$/.test(draft.cust.id) ? numId(draft.cust.id) : undefined;
	const body: any = {
		branch_id: numId(draft.branch),
		pickup_date: draft.pickup,
		expected_return_date: draft.ret,
		notes: draft.notes,
		assigned_staff_id: staffId(draft.staff),
		items: draft.items.map((it) => {
			// The garment's own alteration first, then one for each accessory (named in its location, as the website does).
			const g = s.inventory.garments.find((x) => x.id === it.gid);
			const alts = [
				...(it.alt.on ? [it.alt] : []),
				...(it.extra ?? []).filter((a) => a.on),
				...Object.entries(it.accAlt ?? {}).filter(([id, a]) => a.on && it.acc.includes(id)).map(([id, a]) => ({ ...a, loc: (g?.acc.find((x) => x.id === id)?.name ?? "Accessory") + " - " + a.loc.trim() }))
			].map((a) => ({ location: a.loc, requirement: a.req, description: a.desc, assigned_staff_id: staffId(a.tailor), expected_completion_date: a.due }));
			return {
				garment_id: numId(it.gid),
				accessory_ids: it.acc.map(numId),
				...(alts.length ? { alteration: alts[0] } : {}),
				...(alts.length > 1 ? { alterations: alts.slice(1) } : {})
			};
		})
	};
	if (draft.deposit !== "" && !isNaN(+draft.deposit)) body.deposit_amount = +draft.deposit;
	if (known) body.customer_id = known;
	else body.customer = { name: draft.cust.name, phone: draft.cust.phone, email: draft.cust.email, address: draft.cust.address, city: draft.cust.city, pincode: draft.cust.pincode, id_proof_type: draft.cust.idType, id_proof_number: draft.cust.idNo };
	const made = (await api.post("/booking", body)).data;
	const pays = draft.pays.filter((p) => +p.amt > 0).map((p) => ({ amount: +p.amt, mode: p.mode, bank_name: p.mode === "cash" ? "" : p.bank, reference: p.ref }));
	// As the website sends it: a fixed amount goes as the amount entered (the server works out the tax), never as a rounded percentage.
	const disc = +draft.disc > 0
		? { ...(draft.discMode === "percent" ? { type: "percent", percent: +draft.disc } : { type: "amount", amount: Math.round(+draft.disc * 100) / 100, percent: 0 }), reason: draft.discReason || draft.discCat, care_of: draft.discCare, reason_category: draft.discCat }
		: undefined;
	try {
		await api.post("/invoice", { booking_id: made.id, ...(disc ? { discount: disc } : {}), payments: pays });
	} catch (e) {
		await syncAll().catch(() => {});
		throw new Error(`Booking ${made.booking_number} was created, but its invoice was not: ${msg(e)}`);
	}
	// An enquiry this booking came from is marked converted on the server, as the website does after the booking is saved.
	const enq = draft.enquiry ? store.getState().enquiries.enquiries.find((x) => x.code === draft.enquiry) : undefined;
	if (enq) {
		await api.post(`/enquiry/${enq.id}/convert`, { ...(made.customer_id ? { customer_id: made.customer_id } : {}), booking_id: made.id }).catch((e) => toast(`Booking made, but the enquiry could not be marked converted: ${msg(e)}`));
	}
	await syncAll();
	return made.booking_number as string;
}

export const markReadyOnServer = (no: string) => writeThrough(() => api.patch(`/booking/${bid(no)}/ready`));
export const cancelOnServer = (no: string, reason: string, mode = "cash") => writeThrough(() => api.patch(`/booking/${bid(no)}/cancel`, { reason, mode }));

export const paymentOnServer = (no: string, amount: number, mode: string, reference: string, bank = "") =>
	writeThrough(async () => {
		const inv = store.getState().bookings.bookings.find((b) => b.id === no)?.invoice;
		const id = inv ? invoiceIds.get(inv.no) : undefined;
		if (!id) throw new Error("This booking has no invoice to take a payment on");
		await api.post(`/invoice/${id}/payment`, { payments: [{ amount, mode, bank_name: bank, reference }] });
	});

// Step 1, as on the website: collects any deposit and scans each garment. The server marks them verified and the booking stays
// ready to deliver. Resolves to whether the server accepted it.
const verifying = new Map<string, Promise<boolean>>();
export function verifyOnServer(no: string, deposit: number | null, via?: { mode: string; ref: string; bank: string }): Promise<boolean> {
	const run = doVerify(no, deposit, via).finally(() => { if (verifying.get(no) === run) verifying.delete(no); });
	verifying.set(no, run);
	return run;
}
async function doVerify(no: string, deposit: number | null, via?: { mode: string; ref: string; bank: string }): Promise<boolean> {
	try {
		await tracked(async () => {
			await accReady();
			const b = store.getState().bookings.bookings.find((x) => x.id === no);
			if (!b) return;
			if (deposit) await api.post(`/booking/${bid(no)}/collect-deposit`, { amount: deposit, mode: via?.mode ?? "cash", bank_name: via?.bank ?? "", reference: via?.ref ?? "" });
			const garments = store.getState().inventory.garments;
			for (const it of b.items.filter((i) => i.status !== "removed" && !i.verifiedAt && !i.deliveredAt)) {
				const g = garments.find((x) => x.id === it.gid);
				if (g) await api.post(`/booking/${bid(no)}/scan-deliver`, { barcode: g.bc, accessory_ids: it.acc.map(numId) });
			}
		});
		return true;
	} catch (e) {
		toast(msg(e));
		return false;
	}
}

// Step 2: confirming the pickup handover is what delivers the garments on the server.
export const deliverOnServer = (no: string, handover: { kind: "pickup" | "return"; name: string; phone: string; self: boolean; idOk: boolean; notes: string }) =>
	writeThrough(async () => {
		// The handover waits for a verification still on its way, so the server never sees them out of order.
		if (verifying.has(no) && !(await verifying.get(no))) throw new Error("The garments could not be verified, so the handover was not recorded");
		await api.post(`/booking/${bid(no)}/handover`, { kind: handover.kind, person_name: handover.name, person_phone: handover.phone, is_customer: handover.self, id_verified: handover.idOk, notes: handover.notes });
	}, `${no} delivered`);

/** ["7","7","9"] -> [{ accessory_id: 7, quantity: 2 }, { accessory_id: 9, quantity: 1 }] */
export function missingAccessoryCounts(ids: string[]): { accessory_id: number; quantity: number }[] {
	const n = new Map<number, number>();
	for (const id of ids) n.set(numId(id), (n.get(numId(id)) ?? 0) + 1);
	return [...n].map(([accessory_id, quantity]) => ({ accessory_id, quantity }));
}
export type ReturnPayment = { amount: number; mode: string; bank: string; reference: string };
/** The outcome of receiving a garment: done, or refused. `due` is set when the server wants the late fee, damage and balance paid first. */
export type ReturnResult = { ok: true } | { ok: false; error: string; due?: number };

// Receives one garment, and only on the server's say-so. A garment is accepted as returned only against a fully paid invoice, so when
// money is still owing (a replacement or repair cost, a late fee, the rent balance) the server answers "payment required" with the
// amount; the caller then keeps the person on the same screen, collects it, and sends the same return again with the payments.
export async function returnOnServer(no: string, gid: string, date: string, damage: { desc: string; missing: string; repair: number; replace: number; missingIds?: string[]; photos?: string[] } | null, garmentOk: boolean, payments?: ReturnPayment[]): Promise<ReturnResult> {
	const g = store.getState().inventory.garments.find((x) => x.id === gid);
	if (!g) return { ok: false, error: "This garment is not on the server yet. Pull down to refresh." };
	try {
		const res = await tracked(async () => { await accReady(); return api.post(`/booking/${bid(no)}/scan-return`, {
			barcode: g.bc,
			return_date: date,
			...(damage && (damage.desc || damage.repair || damage.replace) ? { damage: { description: damage.desc, missing_items: damage.missing, repair_cost: damage.repair, replacement_cost: damage.replace, garment_ok: garmentOk } } : {}),
			// Same shape the website sends: each missing accessory once, with how many are missing.
			...(damage?.missingIds?.length ? { missing_accessories: missingAccessoryCounts(damage.missingIds) } : {}),
			...(payments?.length ? { payments: payments.map((p) => ({ amount: p.amount, mode: p.mode, bank_name: p.bank, reference: p.reference })) } : {})
		}); });
		const recordId = res?.data?.damage_record_id;
		if (recordId && damage?.photos?.length) {
			let failed = 0;
			for (const uri of damage.photos) await tracked(() => uploadFile(`/damage/${recordId}/photos`, uri, "files")).catch(() => { failed++; });
			if (failed) toast("Garment returned, but " + failed + " photo(s) could not be uploaded");
		}
		return { ok: true };
	} catch (e) {
		if (e instanceof ApiError && e.data?.payment_required) return { ok: false, error: e.message, due: Number(e.data.amount_due) || undefined };
		return { ok: false, error: msg(e) };
	}
}

export const alterationStatusOnServer = (no: string, gid: string, index: number, to: "in_progress" | "completed") =>
	writeThrough(async () => {
		const id = alterationIds.get(`${no}|${gid}|${index}`);
		if (!id) throw new Error("This alteration is not on the server yet. Pull down to refresh.");
		await api.patch(`/alteration/${id}/status`, { status: to });
	});

const itemId = (no: string, gid: string) => {
	const id = itemIds.get(`${no}|${gid}`);
	if (!id) throw new Error("This garment is not on the server yet. Pull down to refresh.");
	return id;
};
export const itemPriceOnServer = (no: string, gid: string, rent: number, reason: string) => writeThrough(() => api.patch(`/booking/${bid(no)}/items/${itemId(no, gid)}/price`, { rent_price: rent, reason }));
export const itemAccessoriesOnServer = (no: string, gid: string, acc: string[], reason: string) => writeThrough(async () => { await accReady(); return api.patch(`/booking/${bid(no)}/items/${itemId(no, gid)}/accessories`, { accessory_ids: acc.map(numId), reason }); });
export const itemExchangeOnServer = (no: string, oldGid: string, newGid: string, reason: string, acc: string[] = []) => writeThrough(() => api.post(`/booking/${bid(no)}/items/${itemId(no, oldGid)}/exchange`, { garment_id: numId(newGid), accessory_ids: acc.map(numId), reason }));
export const itemsAddOnServer = (no: string, gids: string[], acc: Record<string, string[]> = {}) => writeThrough(() => api.post(`/booking/${bid(no)}/items`, { items: gids.map((g) => ({ garment_id: numId(g), accessory_ids: (acc[g] ?? []).map(numId) })) }));
export const itemRemoveOnServer = (no: string, gid: string, reason: string) => writeThrough(() => api.del(`/booking/${bid(no)}/items/${itemId(no, gid)}/delete`, { reason }));

// ---- Customers ----
// A new ID proof document (a photo from the camera or gallery, or a PDF) is sent once the customer exists on the server.
// The customer is saved either way; a failed upload is reported so it can be attached again by editing the customer.
export const customerSaveOnServer = (c: Pick<Customer, "id" | "name" | "phone" | "email" | "city" | "address" | "pincode" | "idType" | "idNo" | "type" | "branch">, isNew: boolean, idDocUri?: string) =>
	writeThrough(async () => {
		const body: any = { name: c.name, phone: c.phone, email: c.email, city: c.city, address: c.address, pincode: c.pincode, id_proof_type: c.idType, id_proof_number: c.idNo, branch_id: c.branch ? numId(c.branch) : undefined };
		let id = c.id;
		if (isNew) id = String((await api.post("/customer", { ...body, ...(c.type === "sale" ? { sale_customer: true } : {}) })).data?.id ?? "");
		else await api.patch(`/customer/${c.id}/update`, body);
		if (idDocUri && isLocalFile(idDocUri)) {
			if (!id) throw new Error("Customer saved, but the ID proof could not be attached. Edit the customer to upload it again.");
			try { await uploadFile(`/customer/${id}/id-proof`, idDocUri, "files"); }
			catch (e) { throw new Error("Customer saved, but the ID proof upload failed: " + msg(e)); }
		}
	}, "Customer saved");
export const customerRemoveOnServer = (id: string) => writeThrough(() => api.del(`/customer/${id}`), "Customer deleted");

// Who took the garments at pickup, or brought them back. Recording the return handover is what makes a booking "returned".
export const handoverOnServer = (no: string, h: { kind: "pickup" | "return"; name: string; phone: string; self: boolean; idOk: boolean; notes: string }) =>
	writeThrough(() => api.post(`/booking/${bid(no)}/handover`, { kind: h.kind, person_name: h.name, person_phone: h.phone, is_customer: h.self, id_verified: h.idOk, notes: h.notes }));

// ---- Enquiries ----
// The category is picked by name on the phone; the server wants its id. A category made from the enquiry form does not exist
// on the server yet, so it is created there first (the same call the website's enquiry form makes).
async function enquiryCategoryId(name: string): Promise<number> {
	const known = categoryIds.get(name);
	if (known) return known;
	const made = (await api.post("/enquiry/category", { name })).data;
	categoryIds.set(made.name ?? name, Number(made.id));
	return Number(made.id);
}

export interface EnquiryPayload {
	name: string;
	phone: string;
	type: "garment" | "event";
	subject: string;
	event: string;
	source: string;
	cat: string;
	garment?: string;
	date: string;
	qty: string | number;
	notes: string;
}

export const enquirySaveOnServer = (d: EnquiryPayload, branch: string, editId?: string) =>
	writeThrough(async () => {
		const body: any = {
			name: d.name,
			phone: d.phone,
			enquiry_type: d.type,
			subject: d.subject,
			event_date: d.event,
			notes: d.notes,
			source: d.source,
			required_date: d.date,
			category_id: d.cat ? await enquiryCategoryId(d.cat) : 0,
			...(d.garment ? { garment_id: numId(d.garment) } : {}),
			...(d.qty ? { quantity: Number(d.qty) } : {})
		};
		if (editId) await api.patch(`/enquiry/${editId}/update`, body);
		else await api.post("/enquiry", { ...body, branch_id: numId(branch) });
	}, editId ? "Enquiry updated" : "Enquiry saved");

export const enquiryStatusOnServer = (id: string, status: string, note?: string, done?: string) =>
	writeThrough(() => api.patch(`/enquiry/${id}/status`, note ? { status, note } : { status }), done);

export const enquiryDeleteOnServer = (id: string) => writeThrough(() => api.del(`/enquiry/${id}/delete`), "Enquiry deleted");

// Runs a change on the server, loads the server's answer back, and hands over what the call returned. A refusal is shown
// to the person (the server's own sentence) and undefined is returned.
// Resolves to a value on success and undefined on failure, so callers close their sheet with `r !== undefined`. A task that returns
// nothing resolves to `true`. It resolves the moment the server accepts the change: the sheet closes and the notice shows at once.
// `lists` are the short lists this change touches; they are read again straight away (one small request each) so the new row is on
// screen as the sheet closes, and the full refresh follows in the background.
async function runAndSync<T>(task: () => Promise<T>, done?: string, lists?: ListKey[]): Promise<(T extends void ? true : T) | undefined> {
	try {
		const r = await tracked(task);
		if (done) toast(done);
		if (lists?.length) void refreshLists(lists);
		return (r === undefined ? true : r) as T extends void ? true : T;
	} catch (e) {
		toast(msg(e));
		return undefined;
	}
}

// A photo is sent after the sheet has closed: the record is already saved, so nothing waits on the upload. A failed upload is
// reported, and the list is read again when it lands so the photo shows.
function uploadInBackground(path: string, uri: string, list: ListKey): void {
	void uploadFile(path, uri)
		.then(() => refreshLists([list]))
		.catch(() => toast("The category was saved, but its photo could not be uploaded"));
}

// ---- Inventory: categories, accessories, garments ----
const catId = (name: string) => {
	const id = categoryIds.get(name);
	if (!id) throw new Error("This category is not on the server yet. Pull down to refresh.");
	return id;
};

export const categorySaveOnServer = (name: string, image: string | undefined, editName?: string) =>
	runAndSync(async () => {
		const made = editName ? (await api.patch(`/category/${catId(editName)}/update`, { name, kind: "garment" })).data : (await api.post("/category", { name, kind: "garment" })).data;
		const id = Number(made?.id ?? (editName ? catId(editName) : 0));
		if (id && isLocalFile(image)) uploadInBackground(`/category/${id}/image`, image!, "garmentCategories");
		return id;
	}, editName ? "Category updated" : "Category added", ["garmentCategories"]);
export const categoryActiveOnServer = (name: string, active: boolean) =>
	flip(() => { store.dispatch(setCategoryActive({ name, active })); }, () => { store.dispatch(setCategoryActive({ name, active: !active })); }, async () => { await api.patch(`/category/${catId(name)}/is_active`, { status: active }); });
export const categoryDeleteOnServer = (name: string) => runAndSync(() => api.del(`/category/${catId(name)}/delete`), "Category deleted", ["garmentCategories"]);

// Changes an accessory that is already on the server (name, rental price, total quantity).
export async function accessorySaveOnServer(name: string, price: number, quantity: number, editId: string, image?: string) {
	let photoFailed = false;
	const saved = await runAndSync(async () => {
		await accReady();
		const made = (await api.patch(`/accessory/${aid(editId)}/update`, { name, rental_price: price, quantity })).data;
		const id = String(made?.id ?? aid(editId));
		// A newly chosen photo is a file on this phone; one already on the server is left as it is.
		if (isLocalFile(image)) await uploadFile(`/accessory/${id}/image`, image!).catch(() => { photoFailed = true; });
		return { id, name, price, quantity, active: true, image };
	}, "Accessory updated", ["accessories"]);
	// Said after "Accessory updated" so the notice is not replaced by it.
	if (saved && photoFailed) toast("Accessory saved, but its photo could not be uploaded. Edit it to try again.");
	return saved;
}

let tempSeq = 0;
// Adds an accessory. It is on screen (and returned) in the same moment as the touch under a temporary id; the server is told
// afterwards. `onResolved` hears the real item when the server accepts it, or nothing when it refuses (the row is then taken off).
// `branch` is the branch the accessory belongs to (a branch user's own is used by the server whatever is sent; a super admin must name one).
export function accessoryAddOnServer(name: string, price: number, quantity: number, onResolved?: (tempId: string, real?: AccessoryItem) => void, image?: string, branch?: string): AccessoryItem {
	const item: AccessoryItem = { id: "tmp-" + ++tempSeq, name, price, quantity, available: quantity, active: true, image, branch: branch || undefined };
	store.dispatch(addAccessory(item));
	beginWrite(); // from now on a refresh cannot overwrite the screen with the server's older list
	toast("Accessory added"); // the row is already on screen; a refusal (below) reports itself and takes the row off
	// A caller's callback must never break the bookkeeping here (a screen may have closed meanwhile).
	const tell = (real?: AccessoryItem) => { try { onResolved?.(item.id, real); } catch { /* ignored */ } };
	const job = (async () => {
		let made: any;
		try {
			made = (await api.post("/accessory", { name, rental_price: price, quantity, ...(branch ? { branch_id: numId(branch) } : {}) })).data;
		} catch (e) {
			store.dispatch(accessoryReplaced({ tempId: item.id }));
			tell();
			toast(msg(e));
			return;
		}
		const realId = made?.id != null ? String(made.id) : undefined;
		if (realId) {
			accessoryAlias.set(item.id, realId);
			const real = { ...item, id: realId };
			store.dispatch(accessoryReplaced({ tempId: item.id, item: real }));
			tell(real);
		} else {
			// Saved, but the server did not say under which id: drop the placeholder; the list read below brings the real row.
			store.dispatch(accessoryReplaced({ tempId: item.id }));
			tell();
		}
		// The photo goes after the id is known and handed on (so nothing waits on the upload); the list is read again below, once it
		// has landed, so the server's photo shows. It is saved already, so a failed upload only says so.
		if (realId && isLocalFile(image)) await uploadFile(`/accessory/${realId}/image`, image!).catch(() => toast("Accessory saved, but its photo could not be uploaded. Edit it to try again."));
	})();
	pendingAcc.add(job);
	void job.catch(() => {}).then(() => {
		pendingAcc.delete(job);
		endWrite(false); // only the accessories are read again; a full refresh here made the app stutter just after Add
		void refreshLists(["accessories"]);
	});
	return item;
}
export const accessoryActiveOnServer = (id: string, active: boolean) =>
	flip(() => { store.dispatch(setAccessoryActive({ id, active })); }, () => { store.dispatch(setAccessoryActive({ id, active: !active })); }, async () => { await accReady(); await api.patch(`/accessory/${aid(id)}/is_active`, { status: active }); });
export const accessoryDeleteOnServer = (id: string) => runAndSync(async () => { await accReady(); return api.del(`/accessory/${aid(id)}/delete`); }, "Accessory deleted", ["accessories"]);

export interface GarmentPayload {
	name: string;
	cat: string;
	brand: string;
	color: string;
	grade: string;
	cost: number;
	rent: number;
	bought: string;
	desc: string;
	active: boolean;
	acc: string[];
	sizes: { size: string; quantity: number }[];
	image?: string;
}

// New stock: one garment (and barcode) per piece. Resolves to the barcodes the server made.
export const garmentCreateOnServer = (p: GarmentPayload, branch: string) =>
	runAndSync(async () => {
		await accReady();
		const made: any[] = (await api.post("/garment", { name: p.name, category_id: catId(p.cat), brand: p.brand, color: p.color, condition_grade: p.grade, purchase_cost: p.cost, rental_price: p.rent, purchase_date: p.bought || undefined, description: p.desc, branch_id: numId(branch), accessory_ids: p.acc.map(numId), is_active: p.active, sizes: p.sizes })).data ?? [];
		if (isLocalFile(p.image)) await uploadToPieces(made.map((g) => g.id), p.image!);
		return made.map((g) => String(g.barcode));
	}, undefined);

// Sends one photo to each new piece, one after another (parallel uploads of the same file made some fail). The photo is copied once
// to a stable file first (as the website reads it once), every piece is tried up to three times, and a piece that still fails is
// reported, so no piece is silently left without its image.
async function uploadToPieces(ids: (string | number)[], uri: string): Promise<void> {
	const snap = await snapshotFile(uri);
	let failed = 0;
	try {
		for (const id of ids) {
			let ok = false;
			for (let attempt = 0; attempt < 3 && !ok; attempt++) {
				try { await uploadFile(`/garment/${id}/image`, snap.uri); ok = true; }
				catch { if (attempt < 2) await new Promise((r) => setTimeout(r, 400 * (attempt + 1))); }
			}
			if (!ok) failed++;
		}
	} finally {
		snap.done();
	}
	if (failed) toast(`Stock added, but the image could not be attached to ${failed} piece${failed === 1 ? "" : "s"}. Add it from Edit.`);
}

export const garmentUpdateOnServer = (id: string, size: string, p: GarmentPayload) =>
	runAndSync(async () => {
		await accReady();
		if (isLocalFile(p.image)) await uploadFile(`/garment/${id}/image`, p.image!);
		const r = (await api.patch(`/garment/${id}/update`, { name: p.name, category_id: catId(p.cat), brand: p.brand, size, color: p.color, condition_grade: p.grade, purchase_cost: p.cost, rental_price: p.rent, purchase_date: p.bought || undefined, description: p.desc, is_active: p.active, accessory_ids: p.acc.map(numId), sizes: p.sizes })).data;
		const added: any[] = Array.isArray(r?.added) ? r.added : [];
			if (isLocalFile(p.image)) {
				const newIds = added.map((g) => (g && typeof g === "object" ? g.id : undefined)).filter((x) => x != null);
				if (newIds.length) await uploadToPieces(newIds, p.image!);
			}
			return added.length as number;
	}, undefined);

// Links accessories to a garment (the full list it should have), as the website does from a garment's page.
// The garment shows them in the same moment as the touch; the server is told afterwards (after any accessory still being created
// has its real id), and the change is undone with the server's reason only if it refuses. No full refresh follows: the screen
// already holds the result, and a full read made the app stutter right after the touch.
export function garmentAccessoriesOnServer(id: string, accessoryIds: string[], done: string): void {
	const before = store.getState().inventory.garments.find((g) => g.id === id)?.acc ?? [];
	store.dispatch(setGarmentAccessories({ id, ids: accessoryIds }));
	beginWrite();
	toast(done); // already on screen; a refusal below undoes it and says why
	void (async () => {
		try {
			if (pendingAcc.size) await Promise.allSettled([...pendingAcc]);
			// Read the ids only now: an accessory created a moment ago has its real id by this point (or was refused).
			const ids = accessoryIds.map((a) => numId(a));
			if (ids.some((n) => !Number.isFinite(n))) throw new Error("The new accessory could not be saved, so it was not added to this garment");
			await api.patch(`/garment/${id}/update`, { accessory_ids: ids });
		} catch (e) {
			store.dispatch(updateGarment({ id, patch: { acc: before } }));
			toast(msg(e));
		} finally {
			endWrite(false);
		}
	})();
}

export const garmentRetireOnServer = (id: string, reason: string) => runAndSync(() => api.post(`/garment/${id}/retire`, { reason }), "Garment retired");
export const garmentRemoveOnServer = (id: string, reason: string) => runAndSync(() => api.del(`/garment/${id}/delete?reason=${encodeURIComponent(reason)}`), "Garment removed from stock");
// The damage workflow lives on the server, but the garment screen reads its damage records and status from the app's own store,
// so once the server accepts the step the same step is applied here. Without this the screen never moved on (no "Return to stock").
export async function garmentDamageOnServer(id: string, action: "mark_damaged" | "repair" | "return_to_stock" | "write_off", body: { note?: string; repairCost?: number; damage?: { description: string; missing: string; repair: number; replace: number } }, done: string) {
	const ok = await runAndSync(() => api.post(`/garment/${id}/damage`, { action, note: body.note || undefined, repair_cost: action === "mark_damaged" ? undefined : body.repairCost, damage: action === "mark_damaged" && body.damage ? { description: body.damage.description, missing_items: body.damage.missing, repair_cost: body.damage.repair, replacement_cost: body.damage.replace } : undefined }), done);
	if (ok === undefined) return ok;
	const note = body.note ?? "";
	if (action === "mark_damaged") store.dispatch(markDamaged({ id, description: body.damage?.description ?? "Damaged", missing: body.damage?.missing ?? "" }));
	else if (action === "repair") store.dispatch(startRepair({ id, cost: body.repairCost ?? 0, note }));
	else if (action === "return_to_stock") store.dispatch(finishRepair({ id, note }));
	else store.dispatch(writeOff({ id, reason: note }));
	return ok;
}

// ---- Alterations ----
type AltFields = { loc: string; req: string; desc: string; tailor: string; due: string };
const altServerId = (no: string, gid: string, index: number) => {
	const id = alterationIds.get(`${no}|${gid}|${index}`);
	if (!id) throw new Error("This alteration is not on the server yet. Pull down to refresh.");
	return id;
};
const altBody = (a: AltFields) => ({ location: a.loc, requirement: a.req, description: a.desc, assigned_staff_id: staffId(a.tailor), expected_completion_date: a.due });

// One new piece of work on a garment, plus any further pieces for the same garment (same tailor and date, as on the website).
export const alterationCreateOnServer = (no: string, gid: string, main: AltFields, more: AltFields[]) =>
	runAndSync(async () => {
		await api.post("/alteration", {
			...altBody(main),
			booking_item_id: itemId(no, gid),
			...(more.length ? { more_alterations: more.map((w) => ({ location: w.loc, requirement: w.req, description: w.desc })) } : {})
		});
	}, more.length ? "Alterations created" : "Alteration created");

export const alterationUpdateOnServer = (no: string, gid: string, index: number, a: AltFields, reassignReason?: string) =>
	runAndSync(async () => {
		await api.patch(`/alteration/${altServerId(no, gid, index)}/update`, { ...altBody(a), ...(reassignReason ? { reassign_reason: reassignReason } : {}) });
	}, "Alteration updated");

export const alterationDeleteOnServer = (no: string, gid: string, index: number) =>
	runAndSync(async () => { await api.del(`/alteration/${altServerId(no, gid, index)}/delete`); }, "Alteration deleted");

// ---- Invoices and discounts ----
const invId = (no: string) => {
	const id = invoiceIds.get(no);
	if (!id) throw new Error("This invoice is not on the server yet. Pull down to refresh.");
	return id;
};
export const invoiceNotesOnServer = (no: string, notes: string) => runAndSync(async () => { await api.patch(`/invoice/${invId(no)}/update`, { notes }); });
export const invoiceStatusOnServer = (no: string, status: "cancelled" | "closed", reason: string) =>
	runAndSync(async () => { await api.patch(`/invoice/${invId(no)}/status`, { status, reason }); }, status === "cancelled" ? "Invoice cancelled" : "Invoice closed");
export const invoiceDeleteOnServer = (no: string) => runAndSync(async () => { await api.del(`/invoice/${invId(no)}/delete`); }, "Invoice deleted");

// Adds a discount. The server decides whether it is within the person's limit; above it, it waits for approval.
export const discountAddOnServer = (no: string, d: { mode: "percent" | "amount"; entered: number; pct: number; amount: number; reason: string; careOf: string; category: string }) =>
	runAndSync(async () => {
		const body = d.mode === "amount"
			? { type: "amount", amount: Math.round(d.entered * 100) / 100, percent: 0, reason: d.reason, care_of: d.careOf, reason_category: d.category }
			: { type: "percent", percent: d.pct, reason: d.reason, care_of: d.careOf, reason_category: d.category };
		const r = (await api.post(`/invoice/${invId(no)}/discount`, body)).data as any;
		toast(r?.needs_approval ? "Discount is above your limit and is waiting for approval" : "Discount applied");
	});
export const discountApproveOnServer = (id: string, note: string) => runAndSync(async () => { await api.patch(`/discount/${id}/approve`, { note }); }, "Discount approved");
export const discountRejectOnServer = (id: string, reason: string) => runAndSync(async () => { await api.patch(`/discount/${id}/reject`, { reason }); }, "Discount rejected");

// ---- Booking edit (dates, staff, deposit, notes and the customer's details), as the website's edit sheet sends it ----
export interface BookingEdit {
	pickup: string; ret: string; staff: string; notes: string; deposit?: number; reason: string;
	customer: { name: string; phone: string; email: string; address: string; city: string; pincode: string; idType: string; idNo: string };
}
export const bookingEditOnServer = (no: string, e: BookingEdit) =>
	runAndSync(async () => {
		await api.patch(`/booking/${bid(no)}/update`, {
			notes: e.notes,
			reason: e.reason,
			pickup_date: e.pickup,
			expected_return_date: e.ret,
			deposit_amount: e.deposit,
			assigned_staff_id: staffId(e.staff),
			customer: { name: e.customer.name, phone: e.customer.phone, email: e.customer.email, address: e.customer.address, city: e.customer.city, pincode: e.customer.pincode, id_proof_type: e.customer.idType, id_proof_number: e.customer.idNo }
		});
	}, "Booking updated");

// ---- Customer notes ----
export const noteIds = new Map<string, number>(); // `${customer id}|${n}` -> note id
// Notes live in the customer's own record, so they are read when a customer is opened and after each change.
export async function refreshCustomerNotes(id: string): Promise<boolean> {
	try {
		// The website reads a customer's notes from the history endpoint (data.notes), as its Notes tab does.
		const body = (await api.get(`/customer/${id}/history`)) as any;
		const d = body?.data ?? body?.message ?? body;
		const raw = d?.notes ?? d?.customer?.notes ?? body?.notes;
		const list: any[] = Array.isArray(raw) ? raw : [];
		[...noteIds.keys()].forEach((k) => { if (k.startsWith(`${id}|`)) noteIds.delete(k); });
		list.forEach((n, i) => { if (n?.id != null) noteIds.set(`${id}|${i}`, Number(n.id)); });
		store.dispatch(customerNotesLoaded({ id, notes: list.map((n) => [String(n?.note ?? n?.text ?? ""), String(n?.created_at ?? "").slice(0, 10), n?.created_by_name ?? n?.by ?? ""] as [string, string, string]) }));
		return true;
	} catch {
		return false; // the notes already shown stay
	}
}
export const customerNoteAddOnServer = (id: string, note: string) =>
	runAndSync(async () => {
		await api.post(`/customer/${id}/notes`, { note });
		// The note is saved; if reading it back fails, show it locally so it is never missing from the list.
		if (!(await refreshCustomerNotes(id))) store.dispatch(addNote({ id, text: note, date: new Date().toISOString().slice(0, 10), by: store.getState().settings.user }));
	}, "Note added");
export const customerNoteDeleteOnServer = (id: string, index: number) =>
	runAndSync(async () => {
		const nid = noteIds.get(`${id}|${index}`);
		if (!nid) throw new Error("This note is not on the server yet. Reopen the customer.");
		await api.del(`/customer/${id}/notes/${nid}`);
		await refreshCustomerNotes(id);
	}, "Note deleted");

// ---- Expenses, expense categories, vouchers ----
const expCat = (name: string) => {
	const id = expenseCatIds.get(name);
	if (!id) throw new Error("This category is not on the server yet. Pull down to refresh.");
	return id;
};
const voucherOf = (expenseId: string) => {
	const id = voucherIds.get(expenseId);
	if (!id) throw new Error("This voucher is not on the server yet. Pull down to refresh.");
	return id;
};
export interface ExpensePayload { date: string; cat: string; amount: number; mode: string; bank: string; branch: string; notes: string; description?: string }
// The card closes and the notice shows as soon as the server accepts the expense; the list refreshes in the background.
export const expenseSaveOnServer = async (d: ExpensePayload, editId?: string): Promise<boolean> =>
	(await runAndSync(async () => {
		const body = { category_id: expCat(d.cat), expense_date: d.date, description: d.description ?? "", amount: d.amount, payment_mode: d.mode, bank_name: d.bank, notes: d.notes };
		if (editId) await api.patch(`/expense/${editId}/update`, body);
		else await api.post("/expense", { ...body, branch_id: numId(d.branch) });
		return true;
	}, editId ? "Expense updated" : "Expense added", ["expenses"])) !== undefined;
export const expenseDeleteOnServer = (id: string, reason: string) => runAndSync(async () => { await api.del(`/expense/${id}/delete`, { reason }); }, "Expense deleted");

export const expenseCategorySaveOnServer = (name: string, editName?: string) =>
	runAndSync(async () => {
		if (editName) await api.patch(`/expense-category/${expCat(editName)}/update`, { name });
		else await api.post("/expense-category", { name });
		return name;
	}, editName ? "Category updated" : "Category " + name + " added", ["expenseCategories"]);
export const expenseCategoryActiveOnServer = (name: string, active: boolean) =>
	flip(() => { store.dispatch(categoryActiveSet({ name, active })); }, () => { store.dispatch(categoryActiveSet({ name, active: !active })); }, async () => { await api.patch(`/expense-category/${expCat(name)}/is_active`, { status: active }); });
export const expenseCategoryDeleteOnServer = (name: string) => runAndSync(async () => { await api.del(`/expense-category/${expCat(name)}`); }, "Category deleted", ["expenseCategories"]);

export const voucherCreateOnServer = (expenseId: string, by: string, details: string) =>
	runAndSync(async () => {
		const r = (await api.post(`/expense/${expenseId}/voucher`, { ...(staffId(by) ? { authorized_by: staffId(by) } : {}), payment_details: details })).data as any;
		return r?.voucher_number as string | undefined;
	});
export const voucherDetailsOnServer = (expenseId: string, details: string) => runAndSync(async () => { await api.patch(`/voucher/${voucherOf(expenseId)}/payment-details`, { payment_details: details }); }, "Payment details saved");
export const voucherDeleteOnServer = (expenseId: string, reason: string) => runAndSync(async () => { await api.del(`/voucher/${voucherOf(expenseId)}`, { reason }); }, "Voucher deleted");
export const voucherReceiptOnServer = (expenseId: string, uri: string) => runAndSync(async () => { await uploadFile(`/voucher/${voucherOf(expenseId)}/receipt`, uri, "files"); }, "Receipt uploaded");

// ---- Sales: products, sale categories, sales ----
const saleCat = (name: string) => {
	const id = saleCatIds.get(name);
	if (!id) throw new Error("This category is not on the server yet. Pull down to refresh.");
	return id;
};
export const saleCategorySaveOnServer = (name: string, image: string | undefined, editName?: string) =>
	runAndSync(async () => {
		const made = editName ? (await api.patch(`/category/${saleCat(editName)}/update`, { name, kind: "sale" })).data : (await api.post("/category", { name, kind: "sale" })).data;
		const id = Number(made?.id ?? (editName ? saleCat(editName) : 0));
		if (id && isLocalFile(image)) uploadInBackground(`/category/${id}/image`, image!, "saleCategories");
		return id;
	}, editName ? "Category updated" : "Category added", ["saleCategories"]);
export const saleCategoryActiveOnServer = (name: string, active: boolean) =>
	flip(() => { store.dispatch(setSaleCategoryActive({ name, active })); }, () => { store.dispatch(setSaleCategoryActive({ name, active: !active })); }, async () => { await api.patch(`/category/${saleCat(name)}/is_active`, { status: active }); });
export const saleCategoryDeleteOnServer = (name: string) => runAndSync(async () => { await api.del(`/category/${saleCat(name)}/delete`); }, "Category deleted", ["saleCategories"]);

export interface ProductPayload { name: string; cat: string; brand: string; color: string; cost: number; price: number; active: boolean; image?: string }
const productBody = (p: ProductPayload, size: string) => ({ name: p.name, category_id: saleCat(p.cat), brand: p.brand, size, color: p.color, cost_price: p.cost, sale_price: p.price, is_active: p.active });
// Sends one photo to each product (one per size), one after another from a single stable copy of the file, trying each up to three
// times; a product that still fails is reported, so none is silently left without its image.
async function uploadToProducts(ids: (string | number)[], uri: string): Promise<void> {
	if (!ids.length) return;
	const snap = await snapshotFile(uri);
	let failed = 0;
	try {
		for (const id of ids) {
			let ok = false;
			for (let attempt = 0; attempt < 3 && !ok; attempt++) {
				try { await uploadFile(`/sale-product/${id}/image`, snap.uri); ok = true; }
				catch { if (attempt < 2) await new Promise((r) => setTimeout(r, 400 * (attempt + 1))); }
			}
			if (!ok) failed++;
		}
	} finally {
		snap.done();
	}
	if (failed) toast(`Saved, but the photo could not be attached to ${failed} product${failed === 1 ? "" : "s"}. Add it from Edit.`);
}
// New stock: one product (its own SKU) for each size. The photo goes to every one of them.
export const productCreateOnServer = (p: ProductPayload, branch: string, rows: { size: string; qty: number }[]) =>
	runAndSync(async () => {
		const ids: (string | number)[] = [];
		try {
			for (const r of rows) {
				const made = (await api.post("/sale-product", { ...productBody(p, r.size), quantity: r.qty, branch_id: numId(branch) })).data as any;
				if (made?.id) ids.push(made.id);
			}
		} finally {
			if (isLocalFile(p.image)) await uploadToProducts(ids, p.image!);
		}
		return rows.length;
	}, rows.length === 1 ? "Product added to stock" : `${rows.length} products added to stock`);
// Changes a product; any further size rows become new products in the same branch.
export const productUpdateOnServer = (id: string, p: ProductPayload, own: { size: string; delta: number }, more: { size: string; qty: number }[], branch: string) =>
	runAndSync(async () => {
		await api.patch(`/sale-product/${id}/update`, productBody(p, own.size));
		if (own.delta !== 0) await api.patch(`/sale-product/${id}/stock`, { adjust: own.delta, note: "Stock edited from the product form" });
		const ids: (string | number)[] = [];
		try {
			for (const r of more) {
				const made = (await api.post("/sale-product", { ...productBody(p, r.size), quantity: r.qty, branch_id: numId(branch) })).data as any;
				if (made?.id) ids.push(made.id);
			}
		} finally {
			if (isLocalFile(p.image)) await uploadToProducts([id, ...ids], p.image!);
		}
		return more.length;
	}, "Product updated");
export const productActiveOnServer = (id: string, active: boolean) =>
	flip(() => { store.dispatch(setProductActive({ id, active })); }, () => { store.dispatch(setProductActive({ id, active: !active })); }, async () => { await api.patch(`/sale-product/${id}/is_active`, { status: active }); }, active ? "Product activated" : "Product deactivated");
export const productStockOnServer = (id: string, adjust: number, note: string) => runAndSync(async () => { await api.patch(`/sale-product/${id}/stock`, { adjust, note }); }, "Stock updated");

export async function refreshProductHistory(id: string): Promise<void> {
	try {
		const d = (await api.get(`/sale-product/${id}/history`)).data as any;
		const list: any[] = Array.isArray(d) ? d : Array.isArray(d?.history) ? d.history : Array.isArray(d?.events) ? d.events : [];
		store.dispatch(productHistoryLoaded({
			pid: id,
			events: list.map((h, i) => ({
				id: "pe" + id + "-" + i,
				pid: id,
				at: String(h.created_at ?? "").slice(0, 16).replace("T", " "),
				action: (h.action ?? "updated") as ProductEvent["action"],
				desc: h.description ?? h.details ?? h.note ?? "",
				by: h.created_by_name ?? h.staff_name ?? "System"
			}))
		}));
	} catch { /* the history already shown stays */ }
}

export interface SaleInput { branch: string; staff: string; cust: string; phone: string; notes: string; discount: number; items: { pid: string; qty: number }[]; payments: { mode: string; amt: number; bank: string; ref: string }[]; date: string }
// A sale is made on the server first, so its number is the real one.
export const saleCreateOnServer = (d: SaleInput) =>
	runAndSync(async () => {
		const r = (await api.post("/sale", {
			branch_id: numId(d.branch),
			staff_id: staffId(d.staff),
			customer: d.cust || d.phone ? { name: d.cust, phone: d.phone } : undefined,
			payment_mode: d.payments[0]?.mode ?? "cash",
			payments: d.payments.length ? d.payments.map((p) => ({ mode: p.mode, amount: p.amt, bank_name: p.mode === "cash" ? "" : p.bank, reference: p.ref })) : undefined,
			discount_amount: d.discount,
			sale_date: d.date,
			notes: d.notes,
			items: d.items.map((i) => ({ sale_product_id: numId(i.pid), quantity: i.qty }))
		})).data as any;
		return String(r?.sale?.id ?? r?.id ?? "");
	}, "Sale completed");
export const saleCancelOnServer = (id: string, reason: string) => runAndSync(async () => { await api.patch(`/sale/${id}/cancel`, { reason }); }, "Sale cancelled, stock restored");

// ---- Stock transfers ----
export interface TransferInput { kind: "garment" | "product"; toId: string; items: { id: string; qty?: number }[]; type: "temporary" | "permanent"; date: string; expected: string; note: string }
export interface TransferResult { done: string[]; failed: { id: string; error: string }[] }
// One transfer (garment) or product transfer for each item. Every item is tried: one the server refuses (booked for those dates, already
// moving...) does not stop the rest. Returns which ids went through and which did not, with the server's own reason for each.
export const transfersCreateOnServer = (i: TransferInput) =>
	runAndSync(async (): Promise<TransferResult> => {
		const out: TransferResult = { done: [], failed: [] };
		const label = (id: string) => (i.kind === "garment" ? store.getState().inventory.garments.find((g) => g.id === id)?.bc : store.getState().sales.products.find((p) => p.id === id)?.sku) || id;
		for (const it of i.items) {
			const common = { transfer_type: i.type, to_branch_id: numId(i.toId), transfer_date: i.date || undefined, expected_return_date: i.type === "temporary" ? i.expected : undefined, note: i.note || undefined };
			try {
				if (i.kind === "garment") await api.post("/transfer", { garment_id: numId(it.id), ...common });
				else await api.post("/product-transfer", { product_id: numId(it.id), quantity: Number(it.qty), ...common });
				out.done.push(it.id);
			} catch (e) {
				out.failed.push({ id: it.id, error: label(it.id) + ": " + msg(e) });
			}
		}
		const unit = i.kind === "garment" ? "garments" : "products";
		if (out.failed.length) toast(`${out.done.length} transferred, ${out.failed.length} could not be transferred`);
		else toast(out.done.length > 1 ? `${out.done.length} ${unit} transferred` : "Transfer recorded");
		return out;
	});
const tPath = (id: string) => ({ base: id.startsWith("p") ? "/product-transfer" : "/transfer", id: id.slice(1) });
export const transferReturnOnServer = (id: string) => runAndSync(async () => { const t = tPath(id); await api.patch(`${t.base}/${t.id}/return`, {}); return true; }, "Garment returned");
export const transferUnitsOnServer = (id: string, units: number) => runAndSync(async () => { const t = tPath(id); await api.patch(`${t.base}/${t.id}/return`, { quantity: units }); return true; }, "Units returned");
export const transferCancelOnServer = (id: string, reason: string) => runAndSync(async () => { const t = tPath(id); await api.patch(`${t.base}/${t.id}/void`, { reason }); return true; }, "Transfer cancelled");

// ---- Reminders ----
export const reminderStatusOnServer = (id: string, status: "sent" | "skipped") => runAndSync(async () => { await api.patch(`/reminder/${id}/status`, { status }); return true; }, status === "sent" ? "Marked as sent" : "Reminder skipped");
// The reminders the system makes for pickups, returns and overdue bookings are created by this call.
export const remindersRunOnServer = () => runAndSync(async () => { const r = (await api.post("/reminder/run", {})).data as any; toast(`${r?.created ?? 0} reminders created, ${r?.sent ?? 0} emails sent`); return true; });
export const reminderLink = (id: string) => reminderLinks.get(id);

// ---- Staff ----
const roleIdOf = (name: string) => {
	const r = store.getState().staff.roles.find((x) => x.name === name);
	if (!r) throw new Error("No permission role is set up for this role");
	return numId(r.id);
};
export interface StaffPayload { name: string; email: string; phone: string; role: string; branch: string; joined: string; maxDiscount: number; type?: string; autoAssign?: boolean }
// Returns the password the server made, when none was given.
export const staffSaveOnServer = (d: StaffPayload, editId?: string, password?: string) =>
	runAndSync(async () => {
		const body: any = { name: d.name, email: d.email, phone: d.phone, role_id: roleIdOf(d.role), branch_id: d.branch ? numId(d.branch) : null, staff_type: d.type ?? "sales", joining_date: d.joined, max_discount_pct: d.maxDiscount, auto_assign: d.autoAssign !== false };
		if (editId) { await api.patch(`/staff/${editId}/update`, body); return { generated: "" }; }
		const r = await api.post<any>("/staff", { ...body, ...(password ? { password } : {}) });
		return { generated: (r?.generated_password as string) ?? "" };
	}, editId ? "Staff updated" : "Staff created", ["staff"]);
export const staffActiveOnServer = (id: string, active: boolean) =>
	flip(() => { store.dispatch(setStaffActive({ id, active })); }, () => { store.dispatch(setStaffActive({ id, active: !active })); }, async () => { await api.patch(`/staff/${id}/is_active`, { status: active }); }, active ? "Staff activated" : "Staff deactivated");
// A blank password asks the server to make one; it is handed back.
export const staffPasswordOnServer = (id: string, password: string) =>
	runAndSync(async () => { const r = await api.patch<any>(`/staff/${id}/password`, { password }); return { generated: (r?.generated_password as string) ?? "" }; }, password ? "Password updated" : undefined);

// ---- Roles and permissions ----
export const roleSaveOnServer = (name: string, description: string, editId?: string) =>
	runAndSync(async () => {
		// Applied on screen the moment the server accepts it (the new role is selected by id as the sheet closes); the refresh that
		// follows in the background confirms it.
		if (editId) { await api.patch(`/role/${editId}/update`, { name, description }); store.dispatch(updateRole({ id: editId, name, description })); return editId; }
		const made = (await api.post("/role", { name, description })).data as any;
		const id = String(made?.id ?? "");
		if (id) store.dispatch(addRole({ id, name, description }));
		return id;
	}, editId ? "Role updated" : "Role created with every permission switched on. Switch off what it should not have.");
export const roleActiveOnServer = (id: string, active: boolean) =>
	flip(() => { store.dispatch(setRoleActive({ id, active })); }, () => { store.dispatch(setRoleActive({ id, active: !active })); }, async () => { await api.patch(`/role/${id}/update`, { is_active: active }); }, active ? "Role activated" : "Role deactivated. Its users can no longer sign in or use the app.");
export const roleDeleteOnServer = (id: string) => runAndSync(async () => { await api.del(`/role/${id}/delete`); store.dispatch(deleteRole(id)); return true; }, "Role deleted");

// ---- Permission writes ----
// Every permission read or write for one role runs one after another. Without this, two quick switches (or opening a role while a
// save is running) raced: a stale read-back or a rollback overwrote a newer switch, which looked like switches failing at random.
const permQueue = new Map<string, Promise<unknown>>();
const permPending = new Map<string, number>();
function permSerial<T>(roleId: string, task: () => Promise<T>): Promise<T> {
	permPending.set(roleId, (permPending.get(roleId) ?? 0) + 1);
	const run = (permQueue.get(roleId) ?? Promise.resolve()).catch(() => {}).then(task).finally(() => { permPending.set(roleId, (permPending.get(roleId) ?? 1) - 1); });
	permQueue.set(roleId, run);
	return run;
}
// Called from inside a queued task: true when nothing else is waiting for this role, so the server's answer is the newest truth.
const permIdle = (roleId: string) => (permPending.get(roleId) ?? 0) <= 1;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function withRetry<T>(task: () => Promise<T>): Promise<T> {
	try { return await task(); } catch { await wait(400); return task(); }
}

const readRole = async (roleId: string): Promise<Record<string, any[]>> => ((await withRetry(() => api.get<any>("/permissions", { role_id: roleId }))) as any)?.data ?? {};
// Learns the server ids from a read and, when nothing newer is queued, puts the server's switches on screen.
const absorb = (roleId: string, data: Record<string, any[]>) => {
	const { perms, special, extra, catalog } = mapRolePermissions(roleId, data);
	store.dispatch(extraPermissionsSeen(catalog));
	if (permIdle(roleId)) store.dispatch(rolePermsRestored({ role: roleId, perms: perms[roleId], special: special[roleId], extra }));
};

// A role's switches are read when it is opened (the sign-in only brings the signed-in person's own).
export function loadRolePermissions(roleId: string): Promise<void> {
	return permSerial(roleId, async () => { absorb(roleId, await readRole(roleId)); }).catch(() => { /* the switches already shown stay */ });
}
const sendPerms = async (roleId: string, ids: number[], value: boolean) => {
	if (!ids.length) throw new Error("The server has no permission for this switch. Check the Roles & Permissions list on the server.");
	await withRetry(() => api.patch(`/permissions/${roleId}`, ids.map((id) => ({ permission_id: id, permission: value }))));
};
// After a save, the role is read back: if the server really holds these permissions in the new state the screen is refreshed from it;
// if it does not, the save did not take and the switch goes back with a clear reason (never a false "Saved").
const confirmPerms = async (roleId: string, ids: number[], value: boolean) => {
	// Verify only. The screen is never rewritten from this read: the switch already shows what the person chose, and a late or stale
	// read must not move any switch on its own. A failure throws, which puts the switches back to the server's real state.
	for (let i = 0; i < 2; i++) {
		let data: Record<string, any[]>;
		try { data = await readRole(roleId); } catch { return; } // cannot verify: the save itself succeeded
		const mine = Object.values(data).flatMap((l: any) => l ?? []).filter((p: any) => ids.includes(Number(p.permission_id ?? p.permissions?.id ?? p.id)));
		if (!mine.some((p: any) => !!p.permission !== value)) return;
		if (i === 1) throw new Error("The server did not save this permission. Try again.");
		await wait(500);
	}
};
// The server ids behind one switch. They are learned when the role's permissions are read; if that read has not finished (or failed)
// when a switch is used, the role is read now, so the switch works without reopening the role.
const permissionIdsFor = async (roleId: string, find: () => number[]): Promise<number[]> => {
	const known = find();
	if (known.length) return known;
	mapRolePermissions(roleId, await readRole(roleId));
	const own = find();
	if (own.length) return own;
	// This role's list does not carry it (for example a role that was just created): learn the ids from the other roles, which share them.
	for (const other of store.getState().staff.roles.filter((x) => x.id !== roleId)) {
		try { mapRolePermissions(other.id, await readRole(other.id)); } catch { continue; }
		const found = find();
		if (found.length) return found;
	}
	return [];
};
// A role's switches as they are now, so a refused change can put them back exactly if the server cannot be read.
const snapshotPerms = (roleId: string) => {
	const s = store.getState().staff;
	return { role: roleId, perms: JSON.parse(JSON.stringify(s.perms[roleId] ?? {})), special: JSON.parse(JSON.stringify(s.special[roleId] ?? {})), extra: { ...(s.extra[roleId] ?? {}) } };
};
// A refused change: the server's own state is the truth, so the role is read again (queued behind any later switch).
const revertPerms = (snap: ReturnType<typeof snapshotPerms>) => {
	void permSerial(snap.role, async () => { absorb(snap.role, await readRole(snap.role)); }).catch(() => { store.dispatch(rolePermsRestored(snap)); });
};
const permWrite = (roleId: string, apply: () => void, find: () => number[], value: boolean, done?: string) => {
	const snap = snapshotPerms(roleId);
	return flip(apply, () => revertPerms(snap), () => permSerial(roleId, async () => {
		const ids = await permissionIdsFor(roleId, find);
		await sendPerms(roleId, ids, value);
		await confirmPerms(roleId, ids, value);
	}), done);
};
export const permissionSetOnServer = (roleId: string, module: string, kind: "view" | "change", value: boolean) =>
	permWrite(roleId, () => { store.dispatch(setPerm({ role: roleId, module, key: kind, value })); }, () => findModulePermissionIds(roleId, module, kind), value);
export const specialSetOnServer = (roleId: string, key: SpecialKey, value: boolean) =>
	permWrite(roleId, () => { store.dispatch(setSpecial({ role: roleId, key, value })); }, () => findSpecialPermissionIds(roleId, key), value);
// A server permission that has no fixed switch in the app, switched by its server name.
export const extraSetOnServer = (roleId: string, name: string, value: boolean) =>
	permWrite(roleId, () => { store.dispatch(setExtra({ role: roleId, name, value })); }, () => extraPermissionId(roleId, name), value);
// Grant all / Revoke all covers every permission of the role, sensitive or not. The server's set-all is sent first; then the role is read
// back and any permission it left in the other state (the sensitive ones, or any it does not know by name) is set explicitly by id.
export const permissionsAllOnServer = (roleId: string, value: boolean) => {
	const snap = snapshotPerms(roleId);
	return flip(() => { store.dispatch(setAllPerms({ role: roleId, value })); }, () => revertPerms(snap), () => permSerial(roleId, async () => {
		await withRetry(() => api.patch(`/permissions/${roleId}/set-all?permission=${value}`, {}));
		const data = await readRole(roleId);
		const left: number[] = Object.values(data).flatMap((list: any) => (list ?? []).filter((p: any) => !!p.permission !== value).map((p: any) => Number(p.permission_id)));
		if (left.length) await sendPerms(roleId, left, value);
		absorb(roleId, left.length ? await readRole(roleId) : data);
	}), value ? "All permissions granted" : "All permissions revoked");
};

// ---- Branches and financial years ----
export interface BranchPayload { name: string; code: string; city: string; phone: string; email: string; gst: string; deposit: boolean; depositPct: number; address: string; test: boolean }
export const branchSaveOnServer = (b: BranchPayload, editId?: string) =>
	runAndSync(async () => {
		const body = { name: b.name, code: b.code, address: b.address, city: b.city, contact_number: b.phone, email: b.email, gst_id: b.gst, is_test: b.test, deposit_enabled: b.deposit, deposit_percent: b.deposit ? b.depositPct : 0 };
		if (editId) await api.patch(`/branch/${editId}/update`, body);
		else await api.post("/branch", body);
		return true;
	}, "Branch saved", ["branches"]);
// The switch flips at once; the server is told afterwards and the change is undone (with the reason) only if it refuses it.
export const branchActiveOnServer = (id: string, active: boolean) =>
	flip(() => { store.dispatch(setBranchActive({ id, active })); }, () => { store.dispatch(setBranchActive({ id, active: !active })); }, async () => { await api.patch(`/branch/${id}/is_active`, { status: active }); });
export const branchDeleteOnServer = (id: string) => runAndSync(async () => { await api.del(`/branch/${id}`); return true; }, "Branch deleted", ["branches"]);
export const barcodeSaveOnServer = (id: string, prefix: string, digits: number) => runAndSync(async () => { await api.patch(`/branch/${id}/update`, { barcode_prefix: prefix, barcode_digits: digits }); return true; }, "Barcode settings saved", ["branches"]);

// Only the list of years is read back after a change (one request) instead of the whole app's data, and the sheet is released as soon as
// the server has accepted the change, so Create / Save / Lock respond without waiting for any refresh.
const refreshYears = async () => {
	try {
		const r = (await api.get<any>("/financial-year")) as any;
		const rows: any[] = Array.isArray(r?.message) ? r.message : r?.message?.data ?? r?.data ?? [];
		store.dispatch(yearsLoaded(rows.map(mapYear)));
	} catch { /* the list stays as it was; the next refresh fixes it */ }
};
export const yearSaveOnServer = async (y: { label: string; start: string; end: string }, editId?: string): Promise<boolean> => {
	try {
		await tracked(async () => {
			const body = { label: y.label, start_date: y.start, end_date: y.end };
			if (editId) await api.patch(`/financial-year/${editId}/update`, body);
			else await api.post("/financial-year", body);
		});
		toast(editId ? "Financial year updated" : "Financial year created");
		void refreshYears();
		return true;
	} catch (e) {
		toast(msg(e));
		return false;
	}
};
export const yearLockOnServer = async (id: string, locked: boolean, reason?: string): Promise<boolean> => {
	try {
		await tracked(async () => { await api.patch(`/financial-year/${id}/lock`, reason ? { locked, reason } : { locked }); });
		toast(locked ? "Financial year locked" : "Financial year unlocked");
		void refreshYears();
		return true;
	} catch (e) {
		toast(msg(e));
		return false;
	}
};

// ---- Settings and profile ----
export const settingsSaveOnServer = (c: AppSettings) =>
	runAndSync(async () => {
		// Security deposit is a per-branch setting (Branches > edit). The shop-wide settings call must never carry it, or the server applies it to every branch.
		const { deposit_enabled: _de, deposit_percent: _dp, ...rest } = getRawSettings();
		const body: Record<string, string> = {
			...rest,
			company_name: c.company, tax_percent: String(c.tax), advance_percent: String(c.advance), enforce_advance: String(c.enforceAdvance),
			late_fee_type: c.lateFeeType, late_fee_daily_amount: String(c.lateFee),
			late_fee_grace_days: String(c.lateGraceDays), late_fee_cap: String(c.lateCap), late_fee_slabs: JSON.stringify(c.lateSlabs.map((s) => ({ from_day: s.from, to_day: s.to, amount: s.amount }))),
			max_discount_percent: String(c.maxDiscountPct), buffer_days: String(c.bufferDays), bulk_threshold: String(c.bulkThreshold), bulk_assign_rule: c.bulkRule,
			bulk_assign_staff_type: c.bulkStaffType, reminder_pickup_days_before: String(c.pickupReminderDays), reminder_return_days_before: String(c.returnReminderDays),
			require_id_proof: String(c.requireId), whatsapp_country_code: c.countryCode, invoice_terms: c.terms
		};
		await api.patch("/setting", body);
		return true;
	}, "Settings saved");
export const profileSaveOnServer = (name: string, phone: string) => runAndSync(async () => { await api.patch("/profile", { name, phone }); return true; }, "Profile updated");
export const passwordChangeOnServer = (current: string, next: string) => runAndSync(async () => { await api.patch("/profile/password", { current_password: current, new_password: next }); return true; }, "Password changed");

// ---- Editing an invoice (as the website's Edit invoice) ----
/** The invoice as the server holds it: its lines, the garments whose rent can still change (with the booked price as the lowest allowed),
 *  discounts, tax, payments and the money. The same record the website's editable invoice is drawn from. */
export async function invoiceDetail(no: string): Promise<any> {
	return (await api.get(`/invoice/${invId(no)}`)).data ?? {};
}

/** Saves the changed rents (with the reason) and the notes in one request, like the website, then reads the lists again. Resolves to the error, or "". */
export async function invoiceUpdateOnServer(no: string, body: { reason: string; notes: string; items: { garment_id: number; rent_price: number }[] }): Promise<string> {
	try {
		await tracked(async () => { await api.patch(`/invoice/${invId(no)}/update`, body); });
		await syncAll().catch(() => {});
		return "";
	} catch (e) {
		return msg(e);
	}
}
