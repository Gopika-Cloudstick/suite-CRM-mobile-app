// Changes made in the app are sent to the server. The screens update at once (so nothing waits on the network), then the
// server's answer is loaded back: what the server accepted replaces what the screen guessed, and a change the server
// refused is shown to the person and undone.
import { api } from "./client";
import { alterationIds, apiBookingId, invoiceIds, itemIds, numId } from "./mappers";
import { syncAll } from "./sync";
import { toast } from "@/common/utils/toast";
import { store } from "@/store";
import { nbTotals } from "@/modules/bookings/utils/draftMath";
import type { BookingDraft } from "@/modules/bookings/types/booking.types";
import type { Customer } from "@/modules/customers/types/customer.types";

const msg = (e: unknown) => (e instanceof Error ? e.message : "The server could not do that");

export function writeThrough(task: () => Promise<unknown>, done?: string): void {
	void task()
		.then(() => syncAll())
		.then(() => { if (done) toast(done); })
		.catch(async (e) => {
			toast(msg(e));
			await syncAll().catch(() => {});
		});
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
		items: draft.items.map((it) => ({
			garment_id: numId(it.gid),
			accessory_ids: it.acc.map(numId),
			...(it.alt.on ? { alteration: { location: it.alt.loc, requirement: it.alt.req, description: it.alt.desc, assigned_staff_id: staffId(it.alt.tailor), expected_completion_date: it.alt.due } } : {})
		}))
	};
	if (draft.deposit !== "" && !isNaN(+draft.deposit)) body.deposit_amount = +draft.deposit;
	if (known) body.customer_id = known;
	else body.customer = { name: draft.cust.name, phone: draft.cust.phone, email: draft.cust.email, address: draft.cust.address, city: draft.cust.city, id_proof_type: draft.cust.idType, id_proof_number: draft.cust.idNo };
	const made = (await api.post("/booking", body)).data;
	const pays = draft.pays.filter((p) => +p.amt > 0).map((p) => ({ amount: +p.amt, mode: p.mode, bank_name: p.mode === "cash" ? "" : p.bank, reference: p.ref }));
	const disc = +draft.disc > 0 ? { percent: draft.discMode === "percent" ? +draft.disc : Math.round((+draft.disc / (t.sub || 1)) * 10000) / 100, reason: draft.discReason || draft.discCat, care_of: draft.discCare } : undefined;
	try {
		await api.post("/invoice", { booking_id: made.id, ...(disc ? { discount: disc } : {}), payments: pays });
	} catch (e) {
		await syncAll().catch(() => {});
		throw new Error(`Booking ${made.booking_number} was created, but its invoice was not: ${msg(e)}`);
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

export const deliverOnServer = (no: string, deposit: number | null, via?: { mode: string; ref: string; bank: string }) =>
	writeThrough(async () => {
		const b = store.getState().bookings.bookings.find((x) => x.id === no);
		if (!b) return;
		if (deposit) await api.post(`/booking/${bid(no)}/collect-deposit`, { amount: deposit, mode: via?.mode ?? "cash", bank_name: via?.bank ?? "", reference: via?.ref ?? "" });
		const garments = store.getState().inventory.garments;
		for (const it of b.items.filter((i) => i.status !== "removed" && !i.deliveredAt)) {
			const g = garments.find((x) => x.id === it.gid);
			if (g) await api.post(`/booking/${bid(no)}/scan-deliver`, { barcode: g.bc, accessory_ids: it.acc.map(numId) });
		}
	}, `${no} delivered`);

export const returnOnServer = (no: string, gid: string, date: string, damage: { desc: string; missing: string; repair: number; replace: number; missingIds?: string[] } | null, garmentOk: boolean) =>
	writeThrough(async () => {
		const g = store.getState().inventory.garments.find((x) => x.id === gid);
		if (!g) return;
		await api.post(`/booking/${bid(no)}/scan-return`, {
			barcode: g.bc,
			return_date: date,
			...(damage && (damage.desc || damage.repair || damage.replace) ? { damage: { description: damage.desc, missing_items: damage.missing, repair_cost: damage.repair, replacement_cost: damage.replace, garment_ok: garmentOk } } : {}),
			...(damage?.missingIds?.length ? { missing_accessory_ids: [...new Set(damage.missingIds.map(numId))] } : {})
		});
	});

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
export const itemAccessoriesOnServer = (no: string, gid: string, acc: string[], reason: string) => writeThrough(() => api.patch(`/booking/${bid(no)}/items/${itemId(no, gid)}/accessories`, { accessory_ids: acc.map(numId), reason }));
export const itemExchangeOnServer = (no: string, oldGid: string, newGid: string, reason: string) => writeThrough(() => api.post(`/booking/${bid(no)}/items/${itemId(no, oldGid)}/exchange`, { garment_id: numId(newGid), accessory_ids: [], reason }));
export const itemsAddOnServer = (no: string, gids: string[]) => writeThrough(() => api.post(`/booking/${bid(no)}/items`, { items: gids.map((g) => ({ garment_id: numId(g) })) }));
export const itemRemoveOnServer = (no: string, gid: string, reason: string) => writeThrough(() => api.del(`/booking/${bid(no)}/items/${itemId(no, gid)}/delete`, { reason }));

// ---- Customers ----
export const customerSaveOnServer = (c: Pick<Customer, "id" | "name" | "phone" | "email" | "city" | "address" | "idType" | "idNo" | "type" | "branch">, isNew: boolean) =>
	writeThrough(async () => {
		const body: any = { name: c.name, phone: c.phone, email: c.email, city: c.city, address: c.address, id_proof_type: c.idType, id_proof_number: c.idNo, branch_id: c.branch ? numId(c.branch) : undefined };
		if (isNew) await api.post("/customer", { ...body, ...(c.type === "sale" ? { sale_customer: true } : {}) });
		else await api.patch(`/customer/${c.id}/update`, body);
	}, "Customer saved");
export const customerRemoveOnServer = (id: string) => writeThrough(() => api.del(`/customer/${id}`), "Customer deleted");

// Who took the garments at pickup, or brought them back. Recording the return handover is what makes a booking "returned".
export const handoverOnServer = (no: string, h: { kind: "pickup" | "return"; name: string; phone: string; self: boolean; idOk: boolean; notes: string }) =>
	writeThrough(() => api.post(`/booking/${bid(no)}/handover`, { kind: h.kind, person_name: h.name, person_phone: h.phone, is_customer: h.self, id_verified: h.idOk, notes: h.notes }));
