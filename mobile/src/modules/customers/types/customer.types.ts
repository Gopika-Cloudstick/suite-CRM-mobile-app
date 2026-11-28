export interface Customer {
	id: string;
	code: string;
	name: string;
	phone: string;
	email: string;
	city: string;
	address: string;
	idType: string;
	idNo: string;
	type: "rental" | "sale";
	/** The branch the customer was registered at. */
	branch: string;
	since: string;
	notes: [text: string, date: string][];
}

export type CustomerInput = Pick<Customer, "name" | "phone" | "email" | "city" | "address" | "idType" | "idNo">;
