export interface Transfer {
	id: string;
	kind: "garment" | "product";
	name: string;
	code: string;
	from: string;
	to: string;
	type: "temporary" | "permanent";
	date: string;
	expected: string;
	returned: string;
	note: string;
	by: string;
	status: "active" | "completed" | "returned" | "cancelled";
}
