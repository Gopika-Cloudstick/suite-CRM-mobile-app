import { deliverFile, fetchInvoicePdf } from "@/common/api/exporter";
import { syncAll } from "@/common/api/sync";
import { ApiError } from "@/common/api/client";
import type { Booking } from "@/modules/bookings/types/booking.types";

/** Digits only, with the country code in front exactly once: "98765 43210" + "91" -> "919876543210". */
export function waNumber(phone: string, countryCode: string): string {
	const cc = countryCode.replace(/\D/g, "") || "91";
	let d = phone.replace(/\D/g, "").replace(/^0+/, "");
	if (d.length > 10 && d.startsWith(cc)) d = d.slice(cc.length);
	return cc + d;
}

// A wa.me link can only carry text, never a file, so it is not used: that is what sent the invoice as a plain message.
// The invoice PDF itself (the same file "View invoice" shows) is fetched from the server first, so a failure is reported before
// anything opens, and then handed to the phone's share sheet. Choosing WhatsApp there attaches the PDF to the message.
export async function sendInvoiceOnWhatsApp(b: Booking, customer: { name: string; phone: string }): Promise<void> {
	const no = b.invoice?.no;
	if (!no) throw new ApiError("This booking has no invoice yet.");
	if (!customer.phone.replace(/\D/g, "")) throw new ApiError("This customer has no phone number.");

	let file;
	try {
		file = await fetchInvoicePdf(no);
	} catch (e) {
		if (!(e instanceof ApiError) || e.status === 401) throw e;
		await syncAll().catch(() => {});
		file = await fetchInvoicePdf(no);
	}
	await deliverFile(file.uri, file.name, "pdf", "share");
}
