import type { Booking } from "@/modules/bookings/types/booking.types";
import { balOf } from "@/modules/bookings/utils/bookingMath";

// The filters of the website's invoice list: status, payment mode, the billing dates, the branch, and invoices with a balance.
export interface InvoiceFilters {
	status: string;
	mode: string;
	from: string;
	to: string;
	branch: string;
	pending: boolean;
}

export const noInvoiceFilters: InvoiceFilters = { status: "", mode: "", from: "", to: "", branch: "", pending: false };

export const invoiceFilterCount = (f: InvoiceFilters) => [f.status, f.mode, f.from, f.to, f.branch, f.pending].filter(Boolean).length;

export function matchesInvoiceFilters(b: Booking, f: InvoiceFilters): boolean {
	const inv = b.invoice;
	if (!inv) return false;
	if (f.status && inv.status !== f.status) return false;
	if (f.mode && !inv.payments.some((p) => p.mode === f.mode)) return false;
	if (f.from && inv.date < f.from) return false;
	if (f.to && inv.date > f.to) return false;
	if (f.branch && b.branch !== f.branch) return false;
	if (f.pending && !(balOf(b) > 0)) return false;
	return true;
}
