export type EnquiryStatus = "new" | "followed_up" | "interested" | "converted" | "lost" | "cancelled";

export interface Enquiry {
	id: string;
	code: string;
	name: string;
	phone: string;
	type: "garment" | "event";
	/** The branch the enquiry was recorded at. */
	branch: string;
	subject: string;
	event: string;
	source: string;
	cat: string;
	/** The garment picked from stock, when one was (otherwise the name is just typed in `subject`). */
	garment?: string;
	date: string;
	qty: number | string;
	status: EnquiryStatus;
	notes: string;
	by: string;
	/** The day the enquiry was recorded. */
	received: string;
	/** Each follow-up: what was said, the day, and who wrote it. */
	followups: [text: string, date: string, by?: string][];
	booking?: string;
}

export type EnquiryInput = Omit<Enquiry, "id" | "code" | "status" | "by" | "received" | "followups" | "booking" | "branch">;

/** The next enquiry number: one above the highest in use, so it never repeats after a delete. */
export const nextEnquiryCode = (all: Enquiry[]) => "ENQ-" + String(all.reduce((m, e) => Math.max(m, parseInt(e.code.replace(/\D/g, ""), 10) || 0), 0) + 1).padStart(4, "0");
