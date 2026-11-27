export type EnquiryStatus = "new" | "followed_up" | "interested" | "converted" | "lost" | "cancelled";

export interface Enquiry {
	id: string;
	code: string;
	name: string;
	phone: string;
	type: "garment" | "event";
	subject: string;
	event: string;
	source: string;
	cat: string;
	date: string;
	qty: number | string;
	status: EnquiryStatus;
	notes: string;
	by: string;
	followups: [text: string, date: string][];
	booking?: string;
}

export type EnquiryInput = Omit<Enquiry, "id" | "code" | "status" | "by" | "followups" | "booking">;
