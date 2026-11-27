export interface Reminder {
	id: string;
	type: "overdue" | "pickup" | "return_due" | "follow_up";
	channel: "whatsapp" | "email";
	status: "pending" | "sent" | "skipped" | "failed";
	booking: string;
	to: string;
	msg: string;
	on: string;
}
